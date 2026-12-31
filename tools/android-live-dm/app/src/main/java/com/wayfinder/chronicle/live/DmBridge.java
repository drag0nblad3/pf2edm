package com.wayfinder.chronicle.live;

import android.app.Activity;
import androidx.webkit.JavaScriptReplyProxy;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicBoolean;
import javax.net.ssl.HttpsURLConnection;

/** Restricted RPC surface: never returns credentials or accepts URLs from the web UI. */
final class DmBridge {
    private final Activity activity;
    private final ChatGptSession session;
    private final ExecutorService worker=Executors.newSingleThreadExecutor();
    private final ConcurrentHashMap<String,Job> jobs=new ConcurrentHashMap<>();
    private volatile boolean closed;
    private final AtomicBoolean providerTesting=new AtomicBoolean();
    private static final class Job {
        final String op;
        Job(String op){this.op=op;}
        volatile boolean cancelled;
        volatile HttpsURLConnection connection;
        void cancel(){cancelled=true;HttpsURLConnection c=connection;if(c!=null)c.disconnect();}
        void check() throws ChatGptSession.Failure {if(cancelled)throw new ChatGptSession.Failure("cancelled");}
    }
    DmBridge(Activity activity){this.activity=activity;session=new ChatGptSession(activity);}
    void receive(String message,JavaScriptReplyProxy reply) {
        if(closed||message.length()>1500000)return;
        try {
            JSONObject req=new JSONObject(message);String id=req.getString("id"),op=req.getString("op");
            if(!id.matches("[a-fA-F0-9-]{36}"))return;
            if("cancel".equals(op)){Job job=jobs.get(id);if(job!=null){job.cancel();if("connect".equals(job.op)||"diagnosticSession".equals(job.op))session.cancelSignIn();}return;}
            // Read diagnostics and open the health test without queuing behind pending authorization.
            if("authDiagnostics".equals(op)){send(reply,id,"done",session.authDiagnostics(),null);return;}
            if("callbackSelfTests".equals(op)){send(reply,id,"done",ChatGptSession.callbackSelfTests(),null);return;}
            if("providerSelfTest".equals(op)){
                if(!providerTesting.compareAndSet(false,true)){send(reply,id,"error",null,"connection_failed");return;}
                Thread t=new Thread(()->{
                    try{send(reply,id,"done",ChatGptSession.providerSelfTest(),null);}
                    catch(Exception e){send(reply,id,"error",null,"connection_failed");}
                    finally{providerTesting.set(false);}
                },"wayfinder-provider-probe");
                t.setDaemon(true);t.start();return;
            }
            if("testCallback".equals(op)){
                try{session.testCallback(req.optString("kind","direct"));send(reply,id,"done",JSONObject.NULL,null);}
                catch(ChatGptSession.Failure e){send(reply,id,"error",null,e.code);}
                return;
            }
            // Recovery must run while the single worker is waiting for the browser callback.
            if("recoverCallback".equals(op)){
                try{session.recoverCallback();send(reply,id,"done",JSONObject.NULL,null);}
                catch(ChatGptSession.Failure e){send(reply,id,"error",null,e.code);}
                return;
            }
            Job job=new Job(op);
            if(jobs.putIfAbsent(id,job)!=null)return;
            worker.execute(()->{
                try {
                    job.check();Object result;
                    switch(op) {
                        case "status":result=session.status();break;
                        case "diagnosticSession":session.diagnosticSession(new ChatGptSession.AuthOptions(req.optJSONObject("options")),()->job.cancelled);result=JSONObject.NULL;break;
                        case "connect":result=session.connect(req.isNull("profile")?null:req.getString("profile"),req.isNull("issuedClientId")?null:req.getString("issuedClientId"),new ChatGptSession.AuthOptions(req.optJSONObject("options")),()->job.cancelled);break;
                        case "signout":result=session.signOut();break;
                        case "models":result=session.listModels();break;
                        case "ask":ask(req,job,reply,id);result=JSONObject.NULL;break;
                        default:throw new ChatGptSession.Failure("connection_failed");
                    }
                    job.check();send(reply,id,"done",result,null);
                }catch(Exception e){
                    String code=job.cancelled?"cancelled":e instanceof ChatGptSession.Failure?((ChatGptSession.Failure)e).code:"connection_failed";
                    send(reply,id,"error",null,code);
                }finally{jobs.remove(id,job);}
            });
        }catch(Exception ignored){/* Invalid bridge messages never reach authentication or network. */}
    }
    private void send(JavaScriptReplyProxy reply,String id,String event,Object value,String code) {
        if(closed)return;
        try {
            JSONObject msg=new JSONObject().put("id",id).put("event",event);
            if(value!=null)msg.put("value",value);if(code!=null)msg.put("code",code);
            String raw=msg.toString();
            activity.runOnUiThread(()->{if(!closed)try{reply.postMessage(raw);}catch(RuntimeException ignored){}});
        }catch(Exception ignored){}
    }
    private void ask(JSONObject req,Job job,JavaScriptReplyProxy reply,String id) throws Exception {
        String model=req.getString("model");if(!session.allowedModel(model))throw new ChatGptSession.Failure("model_unavailable");
        JSONArray turns=req.getJSONArray("turns"),input=new JSONArray();
        if(turns.length()==0||turns.length()>128)throw new ChatGptSession.Failure("prompt_too_large");
        for(int i=0;i<turns.length();i++){
            JSONObject t=turns.getJSONObject(i);String role=t.getString("role");
            if(!"user".equals(role)&&!"assistant".equals(role))throw new ChatGptSession.Failure("connection_failed");
            input.put(new JSONObject().put("role",role).put("content",t.getString("content")));
        }
        String body=new JSONObject().put("model",model).put("input",input).put("store",false).put("stream",true).toString();
        String token=session.access();job.check();
        HttpsURLConnection c=ChatGptSession.http(ChatGptSession.API+"/responses",token,"application/json",body);
        job.connection=c;
        try {
            job.check();int status=c.getResponseCode();
            if(status!=200)throw ChatGptSession.httpError(status,ChatGptSession.read(c.getErrorStream(),65536));
            boolean complete=false;int output=0;
            try(BufferedReader in=new BufferedReader(new InputStreamReader(c.getInputStream(),StandardCharsets.UTF_8))){
                String line;StringBuilder event=new StringBuilder();
                while((line=in.readLine())!=null){
                    job.check();
                    if(line.startsWith("data:")) {if(event.length()>0)event.append('\n');event.append(line.substring(5).trim());if(event.length()>1048576)throw new ChatGptSession.Failure("incomplete");continue;}
                    if(!line.isEmpty()||event.length()==0)continue;
                    String payload=event.toString();event.setLength(0);
                    if("[DONE]".equals(payload))break;
                    JSONObject e=new JSONObject(payload);String type=e.optString("type");
                    if("response.output_text.delta".equals(type)) {
                        String delta=e.getString("delta");output+=delta.length();
                        if(output>200000)throw new ChatGptSession.Failure("incomplete");
                        send(reply,id,"delta",delta,null);
                    }else if("response.completed".equals(type)){complete=true;break;}
                    else if("response.incomplete".equals(type))throw new ChatGptSession.Failure("incomplete");
                    else if("response.refusal.delta".equals(type)||"response.refusal.done".equals(type))throw new ChatGptSession.Failure("refused");
                    else if("response.failed".equals(type)||"error".equals(type)){
                        JSONObject response=e.optJSONObject("response");
                        JSONObject error=response==null?e:response.optJSONObject("error");
                        throw new ChatGptSession.Failure(ChatGptSession.errorCode(error==null?"":error.optString("code"),0));
                    }
                }
            }
            if(!complete)throw new ChatGptSession.Failure("incomplete");
            if(output==0)throw new ChatGptSession.Failure("empty_completion");
        }finally{job.connection=null;c.disconnect();}
    }
    void close(){closed=true;session.close();for(Job j:jobs.values())j.cancel();worker.shutdownNow();}
}
