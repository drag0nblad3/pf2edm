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
import javax.net.ssl.HttpsURLConnection;

/** Official open-source Sign in with ChatGPT flow. All methods run on one native worker. */
final class ChatGptSession {
    static final String AUTH = "https://auth.openai.com", API = "https://api.openai.com/v1";
    private static final String TOKEN = AUTH + "/api/accounts/oauth/token";
    private static final String SCOPES = "openid profile email offline_access resource.invoke chatgpt.tokens.use.direct";
    private final Activity activity;
    private final CredentialStore store;
    private JSONObject data;
    private volatile ServerSocket listener;
    private volatile CallbackAttempt callbackAttempt;
    private volatile AuthDiagnostics diagnostics=new AuthDiagnostics();
    // Deliberately omit URLs, account data, state, codes, token bodies and exceptions.
    private static final class AuthDiagnostics {
        volatile String phase="idle",browser="not opened",error="",mode="";
        volatile int port,connections,probes,callbacks,rejected;
        volatile long started;
    }
    JSONObject authDiagnostics() throws Exception {
        AuthDiagnostics d=diagnostics;
        ServerSocket socket=listener;
        return new JSONObject().put("phase",d.phase).put("browser",d.browser).put("error",d.error).put("mode",d.mode)
            .put("port",d.port).put("listening",callbackAttempt!=null&&socket!=null&&socket.isBound()&&!socket.isClosed())
            .put("connections",d.connections).put("probes",d.probes).put("callbacks",d.callbacks)
            .put("rejected",d.rejected).put("elapsedSeconds",d.started==0?0:Math.max(0,(SystemClock.elapsedRealtime()-d.started)/1000));
    }
    private void launchBrowser(Uri url,AuthDiagnostics d) {
        String browser=CustomTabsClient.getPackageName(activity,null);
        if(browser!=null){
            d.browser="Custom Tab";
            CustomTabsIntent tab=new CustomTabsIntent.Builder().build();
            tab.intent.setPackage(browser);tab.launchUrl(activity,url);
        }else{
            d.browser="System browser";activity.startActivity(new Intent(Intent.ACTION_VIEW,url));
        }
    }
    /** Opens a harmless loopback health page in the same browser, without OAuth parameters. */
    void testCallback() throws Failure {
        CallbackAttempt attempt=callbackAttempt;
        ServerSocket socket=listener;
        if(attempt==null||socket==null||socket.isClosed())throw new Failure("callback_timeout");
        activity.runOnUiThread(()->{
            if(callbackAttempt!=attempt||closed)return;
            try{launchBrowser(Uri.parse("http://127.0.0.1:"+socket.getLocalPort()+"/wayfinder-health"),diagnostics);}
            catch(Exception e){diagnostics.error="browser_launch_failed";}
        });
    }
    private AlertDialog recoveryDialog; // UI thread only
    private static final class CallbackAttempt {
        final String redirect,state;
        final long deadline=SystemClock.elapsedRealtime()+600000;
        final AtomicReference<Uri> recovered=new AtomicReference<>();
        CallbackAttempt(String redirect,String state){this.redirect=redirect;this.state=state;}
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
    private static JSONObject json(String url,String token,String body) throws Exception {
        HttpsURLConnection c=http(url,token,"application/x-www-form-urlencoded",body);
        try {int status=c.getResponseCode();if(status!=200)throw httpError(status,read(c.getErrorStream(),65536));return new JSONObject(read(c.getInputStream(),2097152));}
        finally{c.disconnect();}
    }

    JSONObject connect(String profile,String issuedClientId,java.util.function.BooleanSupplier cancelled) throws Exception {
        AuthDiagnostics d=new AuthDiagnostics();d.started=SystemClock.elapsedRealtime();d.phase="preparing";diagnostics=d;
        try{return connectInternal(profile,issuedClientId,cancelled,d);}
        catch(Exception e){
            if(d.error.isEmpty())d.error=cancelled.getAsBoolean()?"cancelled":e instanceof Failure?((Failure)e).code:"connection_failed";
            throw e;
        }
    }
    private JSONObject connectInternal(String profile,String issuedClientId,java.util.function.BooleanSupplier cancelled,AuthDiagnostics d) throws Exception {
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
        try(ServerSocket server=new ServerSocket()) {
            listener=server;if(cancelled.getAsBoolean())throw new Failure("cancelled");server.bind(new InetSocketAddress(InetAddress.getByName("127.0.0.1"),0));server.setSoTimeout(600000);
            d.port=server.getLocalPort();d.phase="listener ready";
            String redirect="http://127.0.0.1:"+server.getLocalPort()+"/auth/callback";
            CallbackAttempt attempt=new CallbackAttempt(redirect,state);callbackAttempt=attempt;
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
            JSONObject tokens=json(TOKEN,null,form("grant_type","authorization_code","client_id",client,"code",code,"code_verifier",verifier,"redirect_uri",redirect,"resource",API));
            d.phase="validating identity";
            JSONObject identity=verifyId(tokens.getString("id_token"),client,nonce);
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
        } finally {callbackAttempt=null;listener=null;}
    }
    /** Opens a native, local-only recovery dialog. Never sends callback data to the WebView. */
    void recoverCallback() throws Failure {
        CallbackAttempt attempt=callbackAttempt;
        if(attempt==null||closed||SystemClock.elapsedRealtime()>=attempt.deadline)throw new Failure("callback_timeout");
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
            Uri recovered=attempt.recovered.getAndSet(null);
            if(recovered!=null){d.callbacks++;return recovered;}
            server.setSoTimeout((int)Math.max(1,Math.min(500,attempt.deadline-SystemClock.elapsedRealtime())));
            try(Socket socket=server.accept()) {
                d.connections++;
                socket.setSoTimeout(3000);
                BufferedReader in=new BufferedReader(new InputStreamReader(socket.getInputStream(),StandardCharsets.US_ASCII));
                String line=boundedLine(in);String[] parts=line==null?new String[0]:line.split(" ");
                for(int headers=0;headers<64;headers++){String h=boundedLine(in);if(h==null||h.isEmpty())break;}
                Uri uri=parts.length==3&&"GET".equals(parts[0])&&parts[1].startsWith("/auth/callback?")&&parts[1].length()<16384
                    ?Uri.parse("http://127.0.0.1:"+server.getLocalPort()+parts[1]):Uri.EMPTY;
                boolean probe=parts.length==3&&"GET".equals(parts[0])&&"/wayfinder-health".equals(parts[1]);
                boolean callbackRequest=parts.length==3&&parts[1].startsWith("/auth/callback");
                boolean valid=attempt.valid(uri);
                if(probe)d.probes++;
                if(callbackRequest){d.callbacks++;if(!valid)d.rejected++;}
                String body=probe?"Wayfinder local callback server is reachable. Return to the app.":valid?"Return to Wayfinder Chronicle to finish signing in.":"Invalid callback.";
                try {
                    OutputStream out=socket.getOutputStream();
                    out.write(("HTTP/1.1 "+((valid||probe)?"200 OK":"400 Bad Request")+"\r\nContent-Type: text/plain\r\nCache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nConnection: close\r\nContent-Length: "+body.length()+"\r\n\r\n"+body).getBytes(StandardCharsets.US_ASCII));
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
    private static JSONObject verifyId(String jwt,String client,String nonce) throws Exception {
        String[] parts=jwt.split("\\.",-1);if(parts.length!=3)throw new Failure("not_granted");
        JSONObject header=new JSONObject(new String(decode(parts[0]),StandardCharsets.UTF_8));
        if(!"RS256".equals(header.optString("alg")))throw new Failure("not_granted");
        String kid=header.isNull("kid")?"":header.optString("kid","");
        if(kid.isEmpty())throw new Failure("not_granted");
        JSONArray keys=json(AUTH+"/.well-known/jwks.json",null,null).getJSONArray("keys");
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
        JSONObject tokens=json(TOKEN,null,form("grant_type","refresh_token","client_id",p.getString("client_id"),"refresh_token",p.getString("refresh_token"),"resource",API));
        JSONObject replacement=new JSONObject(p.toString());setTokens(replacement,tokens,true);
        JSONObject next=new JSONObject(data().toString());next.getJSONObject("profiles").put(p.getString("client_id"),replacement);
        store.write(next);data=next;
        if(!authorized(replacement))throw new Failure("not_granted");
        return replacement.getString("access_token");
    }
    JSONArray listModels() throws Exception {
        JSONArray raw=json(API+"/models",access(),null).getJSONArray("models"),list=new JSONArray();models.clear();
        for(int i=0;i<raw.length();i++) {JSONObject m=raw.getJSONObject(i);if(!"list".equals(m.optString("visibility")))continue;String slug=m.getString("slug");models.add(slug);list.put(new JSONObject().put("slug",slug).put("label",m.getString("display_name")));}
        return list;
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
    void cancelSignIn(){ServerSocket s=listener;if(s!=null)try{s.close();}catch(IOException ignored){}}
    void close(){closed=true;cancelSignIn();}
}
