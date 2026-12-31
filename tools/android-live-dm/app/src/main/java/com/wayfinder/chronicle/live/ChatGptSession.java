package com.wayfinder.chronicle.live;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.os.SystemClock;
import android.text.InputType;
import android.view.WindowManager;
import android.view.inputmethod.EditorInfo;
import android.widget.EditText;
import androidx.browser.customtabs.CustomTabsClient;
import androidx.browser.customtabs.CustomTabsIntent;
import android.net.Uri;
import android.util.Base64;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.*;
import java.math.BigInteger;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.security.spec.RSAPublicKeySpec;
import java.util.*;
import java.util.concurrent.atomic.AtomicReference;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.IntConsumer;
import javax.net.ssl.HttpsURLConnection;

/** Official open-source Sign in with ChatGPT flow. All methods run on one native worker. */
final class ChatGptSession {
    static final String AUTH = "https://auth.openai.com", API = "https://api.openai.com/v1";
    private static final String TOKEN = AUTH + "/api/accounts/oauth/token";
    static final int FIXED_CALLBACK_PORT=1455;
    static final class AuthOptions {
        final boolean fixedPort,fullBrowser,foreground;
        AuthOptions(JSONObject options){
            fixedPort=options==null||options.optBoolean("fixedPort",true);
            fullBrowser=options==null||options.optBoolean("fullBrowser",true);
            foreground=options==null||options.optBoolean("foreground",true);
        }
    }
    private static final String SCOPES = "openid profile email offline_access resource.invoke chatgpt.tokens.use.direct";
    private final Activity activity;
    private final CredentialStore store;
    private JSONObject data;
    private volatile ServerSocket listener;
    private volatile CallbackAttempt callbackAttempt;
    private volatile AuthDiagnostics diagnostics=new AuthDiagnostics();
    // Deliberately omit URLs, account data, state, codes, token bodies and exceptions.
    private static final class AuthDiagnostics {
        volatile String phase="idle",browser="not opened",error="",mode="",bindAddress="",nativeProbe="not started";
        final Map<String,Integer> probeCounts=new ConcurrentHashMap<>();
        volatile int tokenStatus,jwksStatus,refreshStatus,modelStatus,modelCount=-1;
        volatile int port,connections,probes,callbacks,rejected;
        volatile long started,waitTicks,lastWaitTick,maxWaitGapMs;
        volatile String foregroundStatus="not started",modelStage="not started",modelError="";
        volatile int modelAttempts,modelRawCount=-1;
        volatile long modelElapsedMs;
        volatile boolean fixedPort,fullBrowser;
        volatile AuthForegroundService.Lease foregroundLease;
    }
    JSONObject authDiagnostics() throws Exception {
        AuthDiagnostics d=diagnostics;
        ServerSocket socket=listener;
        AuthForegroundService.Lease lease=d.foregroundLease;
        return new JSONObject().put("phase",d.phase).put("browser",d.browser).put("error",d.error).put("mode",d.mode)
            .put("port",d.port).put("bindAddress",d.bindAddress).put("nativeProbe",d.nativeProbe)
            .put("probeCounts",new JSONObject(d.probeCounts)).put("tokenStatus",d.tokenStatus).put("jwksStatus",d.jwksStatus)
            .put("refreshStatus",d.refreshStatus).put("modelStatus",d.modelStatus).put("modelCount",d.modelCount)
            .put("modelStage",d.modelStage).put("modelError",d.modelError).put("modelAttempts",d.modelAttempts).put("modelRawCount",d.modelRawCount).put("modelElapsedMs",d.modelElapsedMs).put("listening",callbackAttempt!=null&&socket!=null&&socket.isBound()&&!socket.isClosed())
            .put("foregroundStatus",lease!=null&&!lease.running?"stopped":d.foregroundStatus)
            .put("fixedPort",d.fixedPort).put("fullBrowser",d.fullBrowser).put("waitTicks",d.waitTicks)
            .put("maxWaitGapMs",d.maxWaitGapMs).put("connections",d.connections).put("probes",d.probes).put("callbacks",d.callbacks)
            .put("rejected",d.rejected).put("elapsedSeconds",d.started==0?0:Math.max(0,(SystemClock.elapsedRealtime()-d.started)/1000));
    }
    private void launchBrowser(Uri url,AuthDiagnostics d) {
        if(d.fullBrowser){
            Intent intent=new Intent(Intent.ACTION_VIEW,url).addCategory(Intent.CATEGORY_BROWSABLE).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            // Resolve a real browser package when possible instead of an app-link handler.
            String preferred=CustomTabsClient.getPackageName(activity,null);
            if(preferred!=null)intent.setPackage(preferred);
            android.content.ComponentName browser=intent.resolveActivity(activity.getPackageManager());
            d.browser="External browser"+(browser==null?"":" ("+browser.getPackageName()+")");
            activity.startActivity(intent);return;
        }
        String browser=CustomTabsClient.getPackageName(activity,null);
        if(browser!=null){
            d.browser="Custom Tab ("+browser+")";
            CustomTabsIntent tab=new CustomTabsIntent.Builder().build();
            tab.intent.setPackage(browser);tab.launchUrl(activity,url);
        }else{
            d.browser="System browser";activity.startActivity(new Intent(Intent.ACTION_VIEW,url));
        }
    }
    /** Opens a harmless loopback health page in the same browser, without OAuth parameters. */
    void testCallback(String kind) throws Failure {
        CallbackAttempt attempt=callbackAttempt;
        ServerSocket socket=listener;
        if(attempt==null||socket==null||socket.isClosed())throw new Failure("callback_timeout");
        String base="http://127.0.0.1:"+socket.getLocalPort();
        String page="https://drag0nblad3.github.io/pf2edm/diagnostics/loopback.html#port="+socket.getLocalPort();
        String url;
        switch(kind){
            case "direct":url=base+"/wayfinder-health";break;
            case "redirect":url=base+"/wayfinder-redirect";break;
            case "callback-path":
                if(attempt.acceptsAuth)throw new Failure("connection_failed");
                url=attempt.redirect+"?state="+attempt.state+"&code=wayfinder-test";break;
            case "https":url=page;break;
            case "https-auto":url=page+"&auto=1";break;
            default:throw new Failure("connection_failed");
        }
        activity.runOnUiThread(()->{
            if(callbackAttempt!=attempt||closed)return;
            try{launchBrowser(Uri.parse(url),diagnostics);}
            catch(Exception e){diagnostics.error="browser_launch_failed";}
        });
    }
    /** Native socket round-trip; no access token, no external network, one probe per attempt. */
    private static void nativeLoopbackProbe(int port,AuthDiagnostics d){
        d.nativeProbe="pending";
        Thread probe=new Thread(()->{
            try(Socket socket=new Socket()){
                socket.connect(new InetSocketAddress(InetAddress.getByName("127.0.0.1"),port),2000);
                socket.setSoTimeout(5000);
                OutputStream out=socket.getOutputStream();
                out.write(("GET /wayfinder-health?test=native HTTP/1.1\r\nHost: 127.0.0.1:"+port+"\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.US_ASCII));out.flush();
                BufferedReader in=new BufferedReader(new InputStreamReader(socket.getInputStream(),StandardCharsets.US_ASCII));
                d.nativeProbe="HTTP/1.1 200 OK".equals(boundedLine(in))?"passed":"unexpected response";
            }catch(Exception e){d.nativeProbe="failed";}
        },"wayfinder-loopback-probe");
        probe.setDaemon(true);probe.start();
    }
    private static final Set<String> PROBE_MODES=Collections.unmodifiableSet(new HashSet<>(Arrays.asList("native","direct","local-redirect","https-link","https-script","https-auto","https-form","https-fetch")));
    static JSONArray callbackSelfTests() throws Exception {
        // Synthetic address, state and values only. No listening socket, token exchange or real registration.
        String base="http://127.0.0.1:1455/auth/callback",q="?state=synthetic&code=example";
        CallbackAttempt fake=new CallbackAttempt(base,"synthetic");
        String[][] cases={
            {"valid callback",base+q,"true"},{"consent denied",base+"?state=synthetic&error=access_denied","true"},
            {"valid issuer",base+q+"&iss=https%3A%2F%2Fauth.openai.com","true"},
            {"wrong state",base+"?state=wrong&code=example","false"},{"missing state",base+"?code=example","false"},
            {"duplicate state",base+q+"&state=synthetic","false"},{"wrong port",base.replace(":1455",":1456")+q,"false"},
            {"wrong IPv4","http://192.0.2.1:1455/auth/callback"+q,"false"},
            {"IPv6","http://[::1]:1455/auth/callback"+q,"false"},
            {"localhost alias","http://localhost:1455/auth/callback"+q,"false"},
            {"wrong scheme",base.replace("http:","https:")+q,"false"},{"wrong path",base+"/extra"+q,"false"},
            {"wrong issuer",base+q+"&iss=https%3A%2F%2Fexample.invalid","false"},
            {"duplicate issuer",base+q+"&iss=https%3A%2F%2Fauth.openai.com&iss=https%3A%2F%2Fauth.openai.com","false"},
            {"duplicate code",base+q+"&code=example","false"},{"duplicate client id",base+q+"&client_id=a&client_id=b","false"},
            {"missing code",base+"?state=synthetic","false"},{"code plus error",base+q+"&error=access_denied","false"},
            {"empty code",base+"?state=synthetic&code=","false"},{"fragment",base+q+"#fragment","false"}
        };
        JSONArray checks=new JSONArray();
        for(String[] c:cases){
            boolean pass=false;
            try{pass=fake.valid(Uri.parse(c[1]))==Boolean.parseBoolean(c[2]);}catch(RuntimeException ignored){}
            checks.put(new JSONObject().put("name",c[0]).put("passed",pass));
        }
        return checks;
    }
    /** Public discovery/TLS check, independent of consent, credentials and the auth worker. */
    static JSONObject providerSelfTest() throws Exception {
        JSONObject result=new JSONObject().put("discoveryStatus",0).put("jwksStatus",0).put("endpointsMatch",false).put("keyCount",0).put("error","")
            .put("apiStatus",0).put("apiError","");
        try{
            JSONObject discovery=publicDocument(AUTH+"/.well-known/openid-configuration",status->putStatus(result,"discoveryStatus",status));
            boolean match=AUTH.equals(discovery.optString("issuer"))
                && (AUTH+"/api/accounts/authorize").equals(discovery.optString("authorization_endpoint"))
                && TOKEN.equals(discovery.optString("token_endpoint"))
                && (AUTH+"/.well-known/jwks.json").equals(discovery.optString("jwks_uri"));
            result.put("endpointsMatch",match);
            JSONObject keys=publicDocument(AUTH+"/.well-known/jwks.json",status->putStatus(result,"jwksStatus",status));
            result.put("keyCount",keys.getJSONArray("keys").length());
        }catch(Exception e){
            result.put("error",e instanceof UnknownHostException?"dns_failed":e instanceof javax.net.ssl.SSLException?"tls_failed":e instanceof SocketTimeoutException?"timeout":e instanceof Failure?((Failure)e).code:"connection_failed");
        }
        // Check API hostname independently from auth.openai.com, using no bearer credential.
        // A 401/403 is an HTTP response and proves reachability, not authorization.
        HttpsURLConnection api=null;
        try{
            api=modelConnection(null);
            result.put("apiStatus",api.getResponseCode());
        }catch(Exception e){result.put("apiError",networkFailure(e));}
        finally{if(api!=null)api.disconnect();}
        return result;
    }
    private static void putStatus(JSONObject result,String name,int status){
        try{result.put(name,status);}catch(Exception ignored){}
    }
    private static JSONObject publicDocument(String endpoint,IntConsumer observeStatus) throws Exception {
        HttpsURLConnection c=(HttpsURLConnection)new URL(endpoint).openConnection();
        c.setInstanceFollowRedirects(false);c.setConnectTimeout(10000);c.setReadTimeout(10000);
        try{
            int status=c.getResponseCode();observeStatus.accept(status);
            if(status!=200)throw new Failure("connection_failed");
            return new JSONObject(read(c.getInputStream(),2097152));
        }finally{c.disconnect();}
    }
    private AlertDialog recoveryDialog; // UI thread only
    private static final class CallbackAttempt {
        final String redirect,state;
        final boolean acceptsAuth;
        final long deadline=SystemClock.elapsedRealtime()+600000;
        final AtomicReference<Uri> recovered=new AtomicReference<>();
        CallbackAttempt(String redirect,String state){this(redirect,state,true);}
        CallbackAttempt(String redirect,String state,boolean acceptsAuth){this.redirect=redirect;this.state=state;this.acceptsAuth=acceptsAuth;}
        boolean valid(Uri uri){
            if(!uri.isHierarchical() || !redirect.equals(uri.buildUpon().clearQuery().fragment(null).build().toString())
                || uri.getFragment()!=null || !Collections.singletonList(state).equals(uri.getQueryParameters("state")))return false;
            List<String> issuer=uri.getQueryParameters("iss"),code=uri.getQueryParameters("code"),error=uri.getQueryParameters("error");
            return (issuer.isEmpty()||Collections.singletonList(AUTH).equals(issuer))
                && uri.getQueryParameters("client_id").size()<=1
                && ((code.size()==1&&!code.get(0).isEmpty()&&error.isEmpty())
                    || (error.size()==1&&!error.get(0).isEmpty()&&code.isEmpty()));
        }
    }
    private volatile boolean closed;
    private final Set<String> models = new HashSet<>();

    static final class Failure extends Exception {
        final String code;
        Failure(String code) { super(code); this.code = code; }
    }
    ChatGptSession(Activity activity) { this.activity=activity; store=new CredentialStore(activity); }
    private JSONObject data() throws Exception {
        if(data==null) {
            data=store.read();
            if(!data.has("profiles")) data.put("profiles",new JSONObject());
            if(!data.has("host")) { data.put("host","urn:uuid:"+UUID.randomUUID()); store.write(data); }
        }
        return data;
    }
    private JSONObject profiles() throws Exception { return data().getJSONObject("profiles"); }
    private JSONObject active() throws Exception {
        JSONObject p=profiles().optJSONObject(data().optString("active"));
        if(p==null || !authorized(p)) throw new Failure("not_granted");
        return p;
    }
    private static boolean authorized(JSONObject p) {
        Set<String> scopes=new HashSet<>(Arrays.asList(p.optString("scope").split(" ")));
        return scopes.contains("chatgpt.tokens.use.direct") && scopes.contains("resource.invoke") &&
            !p.optString("access_token").isEmpty();
    }
    JSONObject status() throws Exception {
        JSONArray list=new JSONArray(); JSONObject ps=profiles();
        for(Iterator<String> keys=ps.keys();keys.hasNext();) {
            String id=keys.next(); JSONObject p=ps.getJSONObject(id);
            list.put(new JSONObject().put("id",id).put("label",p.getString("label")).put("authorized",authorized(p)));
        }
        return new JSONObject().put("active",data().opt("active")==null?JSONObject.NULL:data().opt("active")).put("profiles",list);
    }
    private static String b64(byte[] bytes) { return Base64.encodeToString(bytes,Base64.URL_SAFE|Base64.NO_WRAP|Base64.NO_PADDING); }
    private static byte[] decode(String value) { return Base64.decode(value,Base64.URL_SAFE|Base64.NO_WRAP|Base64.NO_PADDING); }
    private static String random() { byte[] bytes=new byte[32];new SecureRandom().nextBytes(bytes);return b64(bytes); }
    private static String form(String... values) throws Exception {
        StringBuilder out=new StringBuilder();
        for(int i=0;i<values.length;i+=2) {if(i>0)out.append('&');out.append(URLEncoder.encode(values[i],"UTF-8")).append('=').append(URLEncoder.encode(values[i+1],"UTF-8"));}
        return out.toString();
    }
    static HttpsURLConnection http(String url,String token,String contentType,String body) throws Exception {
        HttpsURLConnection c=(HttpsURLConnection)new URL(url).openConnection();
        c.setInstanceFollowRedirects(false);c.setConnectTimeout(15000);c.setReadTimeout(120000);
        if(token!=null)c.setRequestProperty("Authorization","Bearer "+token);
        if(body!=null) {
            c.setRequestMethod("POST");c.setDoOutput(true);c.setRequestProperty("Content-Type",contentType);
            try(OutputStream out=c.getOutputStream()){out.write(body.getBytes(StandardCharsets.UTF_8));}
            catch(Exception e){c.disconnect();throw e;}
        }
        return c;
    }
    static String read(InputStream input,int max) throws Exception {
        if(input==null)return "";
        try(InputStream in=input;ByteArrayOutputStream out=new ByteArrayOutputStream()) {
            byte[] b=new byte[4096];int n;while((n=in.read(b))!=-1){if(out.size()+n>max)throw new Failure("connection_failed");out.write(b,0,n);}
            return out.toString("UTF-8");
        }
    }
    static Failure httpError(int status,String body) {
        String code="";
        try { JSONObject obj=new JSONObject(body); JSONObject e=obj.optJSONObject("error");code=e!=null?e.optString("code"):obj.optString("error"); }catch(Exception ignored){}
        return new Failure(errorCode(code,status));
    }
    static String errorCode(String code,int status) {
        if("subscription_sharing_usage_limit_exceeded".equals(code)||"subscription_sharing_usage_unavailable".equals(code))return "usage_limit";
        if(status==401||"invalid_grant".equals(code)||"invalid_token".equals(code))return "session_expired";
        if(status==403)return "not_granted";
        if(status==429)return "rate_limited";
        if("model_not_found".equals(code))return "model_unavailable";
        return "connection_failed";
    }
    private static JSONObject json(String url,String token,String body) throws Exception {return json(url,token,body,status->{});}
    private static JSONObject json(String url,String token,String body,IntConsumer observeStatus) throws Exception {
        HttpsURLConnection c=http(url,token,"application/x-www-form-urlencoded",body);
        try {int status=c.getResponseCode();observeStatus.accept(status);if(status!=200)throw httpError(status,read(c.getErrorStream(),65536));return new JSONObject(read(c.getInputStream(),2097152));}
        finally{c.disconnect();}
    }

    private AuthForegroundService.Lease prepareListener(ServerSocket server,AuthDiagnostics d,AuthOptions options,java.util.function.BooleanSupplier cancelled) throws Exception {
        d.fixedPort=options.fixedPort;d.fullBrowser=options.fullBrowser;
        listener=server;if(closed||cancelled.getAsBoolean())throw new Failure("cancelled");
        if(options.fixedPort)server.setReuseAddress(true);
        try{server.bind(new InetSocketAddress(InetAddress.getByName("127.0.0.1"),options.fixedPort?FIXED_CALLBACK_PORT:0));}
        catch(BindException e){throw new Failure(options.fixedPort?"callback_port_busy":"connection_failed");}
        d.port=server.getLocalPort();d.bindAddress=server.getInetAddress().getHostAddress();
        if(!options.foreground){d.foregroundStatus="disabled";return null;}
        d.foregroundStatus="starting";
        try{
            AuthForegroundService.Lease lease=AuthForegroundService.start(activity,server);
            d.foregroundLease=lease;d.foregroundStatus="running";
            return lease;
        }catch(Failure e){d.foregroundStatus="failed";throw e;}
    }
    private static void stopForeground(AuthForegroundService.Lease lease,AuthDiagnostics d){
        if(lease!=null){lease.close();d.foregroundLease=null;d.foregroundStatus="stopped";}
    }

    /** A separate, non-authenticating listener session so tests need not create another registration. */
    void diagnosticSession(AuthOptions options,java.util.function.BooleanSupplier cancelled) throws Exception {
        AuthDiagnostics d=new AuthDiagnostics();d.started=SystemClock.elapsedRealtime();d.phase="preparing";d.mode="Diagnostics only";diagnostics=d;
        if(closed||cancelled.getAsBoolean())throw new Failure("cancelled");
        AuthForegroundService.Lease lease=null;
        try(ServerSocket server=new ServerSocket()){
            lease=prepareListener(server,d,options,cancelled);
            if(cancelled.getAsBoolean())throw new Failure("cancelled");
            CallbackAttempt attempt=new CallbackAttempt("http://127.0.0.1:"+d.port+"/auth/callback",random(),false);
            callbackAttempt=attempt;d.phase="diagnostic listener ready";nativeLoopbackProbe(d.port,d);
            waitCallback(server,attempt,d);
        }catch(Exception e){
            if(cancelled.getAsBoolean()||closed){d.phase="diagnostics stopped";throw new Failure("cancelled");}
            if(e instanceof Failure&&"callback_timeout".equals(((Failure)e).code)){d.phase="diagnostics expired";return;}
            d.error=e instanceof Failure?((Failure)e).code:"connection_failed";throw e;
        }finally{stopForeground(lease,d);callbackAttempt=null;listener=null;}
    }

    JSONObject connect(String profile,String issuedClientId,AuthOptions options,java.util.function.BooleanSupplier cancelled) throws Exception {
        AuthDiagnostics d=new AuthDiagnostics();d.started=SystemClock.elapsedRealtime();d.phase="preparing";diagnostics=d;
        try{return connectInternal(profile,issuedClientId,options,cancelled,d);}
        catch(Exception e){
            if(d.error.isEmpty())d.error=cancelled.getAsBoolean()?"cancelled":e instanceof Failure?((Failure)e).code:"connection_failed";
            throw e;
        }
    }
    private JSONObject connectInternal(String profile,String issuedClientId,AuthOptions options,java.util.function.BooleanSupplier cancelled,AuthDiagnostics d) throws Exception {
        if(closed||cancelled.getAsBoolean())throw new Failure("cancelled");
        // An issued client identifier is not an authorization credential. Recover only on explicit
        // request, with a fresh OAuth flow on this existing host; trust identity only after exchange.
        if(issuedClientId!=null&&(profile!=null||!issuedClientId.matches("oaiapp_[A-Za-z0-9_-]{1,256}")))
            throw new Failure("invalid_registration");
        String requested=profile!=null?profile:issuedClientId;
        JSONObject previous=requested==null?null:profiles().optJSONObject(requested);
        if(profile!=null&&previous==null)throw new Failure("not_granted");
        boolean registering=requested==null;
        d.mode=registering?"New registration":issuedClientId!=null?"Recover registration":"Reconnect";
        String client=registering?"dynamic_agent_client":previous!=null?previous.getString("client_id"):issuedClientId;
        String state=random(),nonce=random(),verifier=random();
        String challenge=b64(MessageDigest.getInstance("SHA-256").digest(verifier.getBytes(StandardCharsets.US_ASCII)));
        Uri callback;
        AuthForegroundService.Lease lease=null;
        try(ServerSocket server=new ServerSocket()) {
            lease=prepareListener(server,d,options,cancelled);
            if(cancelled.getAsBoolean())throw new Failure("cancelled");
            d.phase="listener ready";
            String redirect="http://127.0.0.1:"+server.getLocalPort()+"/auth/callback";
            CallbackAttempt attempt=new CallbackAttempt(redirect,state);callbackAttempt=attempt;
            nativeLoopbackProbe(d.port,d);
            Uri.Builder url=Uri.parse(AUTH+"/api/accounts/authorize").buildUpon()
                .appendQueryParameter("client_id",client).appendQueryParameter("ext_agent_host_id",data().getString("host"))
                .appendQueryParameter("response_type","code").appendQueryParameter("redirect_uri",redirect)
                .appendQueryParameter("scope",SCOPES).appendQueryParameter("resource",API).appendQueryParameter("state",state)
                .appendQueryParameter("nonce",nonce).appendQueryParameter("code_challenge_method","S256").appendQueryParameter("code_challenge",challenge);
            if(registering)url.appendQueryParameter("agent_name_hint","Wayfinder Chronicle");
            else if(previous!=null&&!previous.optString("email").isEmpty())url.appendQueryParameter("login_hint",previous.getString("email"));
            // Never place access/refresh tokens in a URL. Open the user's system browser.
            activity.runOnUiThread(()->{
                if(!closed&&!cancelled.getAsBoolean())try{
                    launchBrowser(url.build(),d);
                }catch(Exception e){d.error="browser_launch_failed";try{server.close();}catch(IOException ignored){}}
            });
            d.phase="waiting for callback";
            try{callback=waitCallback(server,attempt,d);d.phase="callback validated";}finally{
                callbackAttempt=null;
                // Keep the foreground lease through token exchange; stop listening as soon as the callback is handled.
                try{server.close();}catch(IOException ignored){}
                activity.runOnUiThread(()->{if(recoveryDialog!=null)recoveryDialog.dismiss();});
            }

            if(cancelled.getAsBoolean())throw new Failure("cancelled");
            if(callback.getQueryParameter("error")!=null)throw new Failure("not_granted");
            String issued=callback.getQueryParameter("client_id");
            if(registering) {if(issued==null||issued.isEmpty()||issued.equals("dynamic_agent_client")||issued.length()>512)throw new Failure("not_granted");client=issued;}
            else if(issued!=null&&!issued.equals(client))throw new Failure("not_granted");
            String code=callback.getQueryParameter("code");
            if(code==null||code.isEmpty())throw new Failure("not_granted");
            d.phase="exchanging authorization code";
            JSONObject tokens=json(TOKEN,null,form("grant_type","authorization_code","client_id",client,"code",code,"code_verifier",verifier,"redirect_uri",redirect,"resource",API),status->d.tokenStatus=status);
            d.phase="validating identity";
            JSONObject identity=verifyId(tokens.getString("id_token"),client,nonce,status->d.jwksStatus=status);
            if(previous!=null&&!previous.getString("subject").equals(identity.getString("sub")))throw new Failure("not_granted");
            JSONObject existing=profiles().optJSONObject(client);
            if(existing!=null&&!existing.getString("subject").equals(identity.getString("sub")))throw new Failure("not_granted");
            String email=identity.isNull("email")?"":identity.optString("email","");
            JSONObject p=new JSONObject().put("client_id",client).put("subject",identity.getString("sub")).put("email",email)
                .put("label",(email.isEmpty()?"ChatGPT":email)+" · "+client.substring(Math.max(0,client.length()-8)));
            setTokens(p,tokens,false);p.put("id_token",tokens.getString("id_token"));
            if(!authorized(p))throw new Failure("not_granted");
            JSONObject next=new JSONObject(data().toString());next.getJSONObject("profiles").put(client,p);next.put("active",client);
            if(closed||cancelled.getAsBoolean())throw new Failure("cancelled");
            d.phase="saving credentials";store.write(next);data=next;models.clear();d.phase="authorized";return status();
        } finally {stopForeground(lease,d);callbackAttempt=null;listener=null;}
    }
    /** Opens a native, local-only recovery dialog. Never sends callback data to the WebView. */
    void recoverCallback() throws Failure {
        CallbackAttempt attempt=callbackAttempt;
        if(attempt==null||!attempt.acceptsAuth||closed||SystemClock.elapsedRealtime()>=attempt.deadline)throw new Failure("callback_timeout");
        activity.runOnUiThread(()->{
            if(closed||callbackAttempt!=attempt||recoveryDialog!=null)return;
            EditText input=new EditText(activity);
            input.setSingleLine(true);
            input.setInputType(InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_VARIATION_URI|InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
            input.setImeOptions(EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING);
            AlertDialog dialog=new AlertDialog.Builder(activity)
                .setTitle("Finish ChatGPT sign-in")
                .setMessage("If the browser could not load the local callback, copy that address and paste it here. Only this sign-in attempt is accepted. Never send the address to another person or chat.")
                .setView(input).setNegativeButton("Cancel",null).setPositiveButton("Finish sign-in",null).create();
            dialog.setOnDismissListener(d->{input.setText("");if(recoveryDialog==dialog)recoveryDialog=null;});
            recoveryDialog=dialog;dialog.show();
            dialog.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
            dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v->{
                String value=input.getText().toString().trim();
                if(callbackAttempt!=attempt||closed||SystemClock.elapsedRealtime()>=attempt.deadline){
                    input.setText("");dialog.dismiss();return;
                }
                try{
                    Uri uri=value.length()<=16384?Uri.parse(value):Uri.EMPTY;
                    if(!attempt.valid(uri)){input.setError("This address does not match the current sign-in. Copy the entire callback address.");return;}
                    attempt.recovered.compareAndSet(null,uri);
                    input.setText("");dialog.dismiss();
                }catch(RuntimeException e){input.setError("Invalid callback address.");}
            });
        });
    }
    private static Uri waitCallback(ServerSocket server,CallbackAttempt attempt,AuthDiagnostics d) throws Exception {
        while(SystemClock.elapsedRealtime()<attempt.deadline) {
            long now=SystemClock.elapsedRealtime();
            if(d.lastWaitTick!=0)d.maxWaitGapMs=Math.max(d.maxWaitGapMs,now-d.lastWaitTick);
            d.lastWaitTick=now;d.waitTicks++;
            Uri recovered=attempt.recovered.getAndSet(null);
            if(recovered!=null){d.callbacks++;return recovered;}
            server.setSoTimeout((int)Math.max(1,Math.min(500,attempt.deadline-SystemClock.elapsedRealtime())));
            try(Socket socket=server.accept()) {
                d.connections++;
                socket.setSoTimeout(3000);
                BufferedReader in=new BufferedReader(new InputStreamReader(socket.getInputStream(),StandardCharsets.US_ASCII));
                String line=boundedLine(in);String[] parts=line==null?new String[0]:line.split(" ");
                for(int headers=0;headers<64;headers++){String h=boundedLine(in);if(h==null||h.isEmpty())break;}
                String target=parts.length==3?parts[1]:"";
                boolean get=parts.length==3&&"GET".equals(parts[0]);
                Uri uri=target.startsWith("/")&&target.length()<16384?Uri.parse("http://127.0.0.1:"+server.getLocalPort()+target):Uri.EMPTY;
                boolean callbackRequest=target.startsWith("/auth/callback");
                boolean validated=get&&target.startsWith("/auth/callback?")&&attempt.valid(uri);
                boolean valid=attempt.acceptsAuth&&validated;
                boolean synthetic=!attempt.acceptsAuth&&validated&&"wayfinder-test".equals(uri.getQueryParameter("code"));
                boolean redirect=get&&"/wayfinder-redirect".equals(target);
                String mode="/wayfinder-health".equals(uri.getPath())?uri.getQueryParameter("test"):null;
                if("/wayfinder-health".equals(target))mode="direct";
                boolean probe=get&&mode!=null&&PROBE_MODES.contains(mode)&&uri.getFragment()==null;
                if(probe){if(!"native".equals(mode))d.probes++;d.probeCounts.merge(mode,1,Integer::sum);}
                if(redirect)d.probeCounts.merge("redirect-start",1,Integer::sum);
                if(parts.length==3&&"OPTIONS".equals(parts[0])&&"/wayfinder-health".equals(uri.getPath()))
                    d.probeCounts.merge("https-preflight",1,Integer::sum); // Diagnostic only; never enable CORS.
                if(synthetic)d.probeCounts.merge("synthetic-callback-path",1,Integer::sum);
                else if(callbackRequest){d.callbacks++;if(!valid)d.rejected++;}
                String body=synthetic?"Synthetic callback received and validated. No authorization was performed.":probe?"Wayfinder local callback server is reachable. Return to the app.":redirect?"Following local redirect.":valid?"Return to Wayfinder Chronicle to finish signing in.":"Invalid callback.";
                String location=redirect?"Location: http://127.0.0.1:"+server.getLocalPort()+"/wayfinder-health?test=local-redirect\r\n":"";
                try {
                    OutputStream out=socket.getOutputStream();
                    out.write(("HTTP/1.1 "+(redirect?"302 Found":(valid||probe||synthetic)?"200 OK":"400 Bad Request")+"\r\n"+location+"Content-Type: text/plain\r\nCache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nConnection: close\r\nContent-Length: "+body.length()+"\r\n\r\n"+body).getBytes(StandardCharsets.US_ASCII));
                    out.flush();
                }catch(IOException ignored){/* A browser closing its page cannot discard a validated callback. */}
                if(valid)return uri;
            }catch(SocketTimeoutException ignored){}catch(IOException e){if(server.isClosed())throw e;}
        }
        throw new Failure("callback_timeout");
    }
    private static String boundedLine(BufferedReader in) throws IOException {
        StringBuilder line=new StringBuilder();int ch;
        while((ch=in.read())!=-1&&ch!='\n'){if(line.length()>=16384)throw new IOException("Callback too large");if(ch!='\r')line.append((char)ch);}
        return line.toString();
    }
    private static JSONObject verifyId(String jwt,String client,String nonce,IntConsumer observeStatus) throws Exception {
        String[] parts=jwt.split("\\.",-1);if(parts.length!=3)throw new Failure("not_granted");
        JSONObject header=new JSONObject(new String(decode(parts[0]),StandardCharsets.UTF_8));
        if(!"RS256".equals(header.optString("alg")))throw new Failure("not_granted");
        String kid=header.isNull("kid")?"":header.optString("kid","");
        if(kid.isEmpty())throw new Failure("not_granted");
        JSONArray keys=json(AUTH+"/.well-known/jwks.json",null,null,observeStatus).getJSONArray("keys");
        boolean valid=false;
        for(int i=0;i<keys.length();i++) {
            JSONObject key=keys.getJSONObject(i);
            if(!kid.equals(key.optString("kid"))||!"RSA".equals(key.optString("kty")))continue;
            PublicKey pub=KeyFactory.getInstance("RSA").generatePublic(new RSAPublicKeySpec(new BigInteger(1,decode(key.getString("n"))),new BigInteger(1,decode(key.getString("e")))));
            Signature signature=Signature.getInstance("SHA256withRSA");signature.initVerify(pub);signature.update((parts[0]+"."+parts[1]).getBytes(StandardCharsets.US_ASCII));
            valid=signature.verify(decode(parts[2]));break;
        }
        JSONObject claims=new JSONObject(new String(decode(parts[1]),StandardCharsets.UTF_8));
        Object aud=claims.opt("aud");boolean audience=client.equals(aud);
        if(aud instanceof JSONArray) {JSONArray a=(JSONArray)aud;for(int i=0;i<a.length();i++)if(client.equals(a.optString(i)))audience=true;if(a.length()>1&&!client.equals(claims.optString("azp")))audience=false;}
        if(claims.has("azp")&&!client.equals(claims.optString("azp")))audience=false;
        if(!valid||!AUTH.equals(claims.optString("iss"))||!audience||!nonce.equals(claims.optString("nonce"))||claims.optLong("exp")<=System.currentTimeMillis()/1000||claims.optString("sub").isEmpty())throw new Failure("not_granted");
        return claims;
    }
    private static void setTokens(JSONObject p,JSONObject tokens,boolean refreshing) throws Exception {
        p.put("access_token",tokens.getString("access_token"));
        if(!"Bearer".equalsIgnoreCase(tokens.optString("token_type","Bearer")))throw new Failure("not_granted");
        if(tokens.has("refresh_token"))p.put("refresh_token",tokens.getString("refresh_token"));
        else if(!refreshing)throw new Failure("not_granted");
        if(tokens.has("scope"))p.put("scope",tokens.getString("scope"));
        else if(!refreshing)throw new Failure("not_granted");
        p.put("expires_at",System.currentTimeMillis()+tokens.getLong("expires_in")*1000L);
    }
    String access() throws Exception {
        JSONObject p=active();
        if(p.optLong("expires_at")>System.currentTimeMillis()+60000)return p.getString("access_token");
        AuthDiagnostics d=diagnostics;d.refreshStatus=0;
        JSONObject tokens=json(TOKEN,null,form("grant_type","refresh_token","client_id",p.getString("client_id"),"refresh_token",p.getString("refresh_token"),"resource",API),status->d.refreshStatus=status);
        JSONObject replacement=new JSONObject(p.toString());setTokens(replacement,tokens,true);
        JSONObject next=new JSONObject(data().toString());next.getJSONObject("profiles").put(p.getString("client_id"),replacement);
        store.write(next);data=next;
        if(!authorized(replacement))throw new Failure("not_granted");
        return replacement.getString("access_token");
    }
    private static HttpsURLConnection modelConnection(String token) throws Exception {
        HttpsURLConnection c=(HttpsURLConnection)new URL(API+"/models").openConnection();
        try{
            c.setInstanceFollowRedirects(false);c.setUseCaches(false);
            c.setConnectTimeout(15000);c.setReadTimeout(25000);c.setRequestMethod("GET");
            c.setRequestProperty("Accept","application/json");
            if(token!=null)c.setRequestProperty("Authorization","Bearer "+token);
            return c;
        }catch(Exception e){c.disconnect();throw e;}
    }
    /** Fixed diagnostic codes only; never report exception messages, response bodies or credentials. */
    private static String networkFailure(Exception e){
        for(Throwable cause=e;cause!=null;cause=cause.getCause()){
            if(cause instanceof UnknownHostException)return "dns_failed";
            if(cause instanceof javax.net.ssl.SSLException)return "tls_failed";
            if(cause instanceof SocketTimeoutException)return "timeout";
            if(cause instanceof ConnectException||cause instanceof NoRouteToHostException)return "connect_failed";
            if(cause instanceof ProtocolException)return "protocol_failed";
            if(cause instanceof SecurityException)return "network_permission";
            if(cause instanceof org.json.JSONException)return "invalid_json";
            if(cause instanceof IllegalArgumentException)return "invalid_request";
            if(cause instanceof Failure)return ((Failure)cause).code;
        }
        return e instanceof IOException?"io_failed":"connection_failed";
    }
    /** Accept only the documented account-specific SIWC catalog; no guessed API model fallback. */
    private static JSONArray parseModelCatalog(JSONArray raw) throws Exception {
        JSONArray list=new JSONArray();Set<String> seen=new HashSet<>();
        for(int i=0;i<raw.length();i++){
            JSONObject m=raw.optJSONObject(i);
            if(m==null||!"list".equals(m.optString("visibility")))continue;
            Object slugValue=m.opt("slug"),labelValue=m.opt("display_name");
            if(!(slugValue instanceof String)||!(labelValue instanceof String))continue;
            String slug=(String)slugValue,label=(String)labelValue;
            if(slug.trim().isEmpty()||label.trim().isEmpty()||!seen.add(slug))continue;
            list.put(new JSONObject().put("slug",slug).put("label",label));
        }
        return list;
    }
    JSONArray listModels() throws Exception {
        AuthDiagnostics d=diagnostics;d.modelStatus=0;d.modelCount=-1;d.modelRawCount=-1;d.modelError="";
        d.modelAttempts++;d.modelStage="checking saved authorization";d.modelElapsedMs=0;
        long began=SystemClock.elapsedRealtime();HttpsURLConnection c=null;models.clear();
        try{
            String token=access();
            d.modelStage="requesting model catalog";
            c=modelConnection(token);
            int status=c.getResponseCode();d.modelStatus=Math.max(0,status);
            if(status<=0)throw new Failure("model_catalog_failed");
            if(status!=200){
                d.modelStage="HTTP response";
                Failure failure=httpError(status,read(c.getErrorStream(),65536));
                throw new Failure(status==403&&"not_granted".equals(failure.code)?"model_catalog_forbidden":failure.code);
            }
            d.modelStage="reading catalog";
            JSONObject payload=new JSONObject(read(c.getInputStream(),8388608));
            JSONArray raw=payload.optJSONArray("models");
            if(raw==null)throw new Failure(payload.optJSONArray("data")!=null?"model_catalog_wrong_envelope":"model_catalog_invalid");
            d.modelRawCount=raw.length();
            JSONArray list=parseModelCatalog(raw);
            for(int i=0;i<list.length();i++)models.add(list.getJSONObject(i).getString("slug"));
            d.modelCount=list.length();d.modelStage=list.length()==0?"no displayable models":"ready";
            return list;
        }catch(Exception e){
            d.modelError=networkFailure(e);models.clear();
            if(e instanceof Failure)throw e;
            throw new Failure("model_catalog_failed");
        }finally{d.modelElapsedMs=SystemClock.elapsedRealtime()-began;if(c!=null)c.disconnect();}
    }
    boolean allowedModel(String slug){return models.contains(slug);}
    JSONObject signOut() throws Exception {
        JSONObject p=profiles().optJSONObject(data().optString("active"));boolean revoked=true;
        if(p!=null) {
            if(!p.optString("refresh_token").isEmpty()){
                revoked=false;
                try {
                    String endpoint=json(AUTH+"/.well-known/openid-configuration",null,null).getString("revocation_endpoint");
                    URI uri=URI.create(endpoint);
                    if(!"https".equals(uri.getScheme())||!"auth.openai.com".equals(uri.getHost())||uri.getUserInfo()!=null)throw new Failure("connection_failed");
                    for(int attempt=0;attempt<2&&!revoked;attempt++){
                        try{HttpsURLConnection c=http(endpoint,null,"application/x-www-form-urlencoded",form("token",p.getString("refresh_token"),"token_type_hint","refresh_token","client_id",p.getString("client_id")));try{revoked=c.getResponseCode()==200;}finally{c.disconnect();}}catch(Exception ignored){}
                        if(!revoked&&attempt==0)Thread.sleep(500);
                    }
                }catch(Exception ignored){}
            }
            JSONObject next=new JSONObject(data().toString());JSONObject saved=next.getJSONObject("profiles").getJSONObject(p.getString("client_id"));
            for(String key:new String[]{"access_token","refresh_token","id_token","scope","expires_at"})saved.remove(key);
            store.write(next);data=next;
        }
        models.clear();return new JSONObject().put("status",status()).put("revoked",revoked);
    }
    void cancelSignIn(){
        ServerSocket s=listener;if(s!=null)try{s.close();}catch(IOException ignored){}
        AuthDiagnostics d=diagnostics;stopForeground(d.foregroundLease,d);
    }
    void close(){closed=true;cancelSignIn();}
}
