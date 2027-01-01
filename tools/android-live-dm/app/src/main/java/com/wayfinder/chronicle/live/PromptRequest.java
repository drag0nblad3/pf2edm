package com.wayfinder.chronicle.live;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Builds one Responses request and reads its token counts. No Android classes, so it can be tested on any JVM. */
final class PromptRequest {
    private static final Pattern GPT=Pattern.compile("^gpt-(\\d{1,3})(?:\\.(\\d{1,3}))?(?:-|$)");
    /** The service documents a limit of four markers in a request. */
    private static final int MAX_MARKS=4;
    private PromptRequest() {}

    /** Markers for repeated text exist from GPT-5.6 on. Older models find repeats by themselves. */
    static boolean takesMarks(String model) {
        Matcher m=GPT.matcher(model);if(!m.find())return false;
        int major=Integer.parseInt(m.group(1)),minor=m.group(2)==null?0:Integer.parseInt(m.group(2));
        return major>5||major==5&&minor>=6;
    }
    static boolean hasFixed(JSONArray turns) {
        for(int i=0;i<turns.length();i++){JSONObject t=turns.optJSONObject(i);if(t!=null&&t.optBoolean("fixed"))return true;}
        return false;
    }
    static String body(String model,JSONArray turns,boolean marked) throws JSONException {
        JSONArray input=new JSONArray();int marks=0;
        for(int i=0;i<turns.length();i++) {
            JSONObject t=turns.getJSONObject(i);String role=t.getString("role"),text=t.getString("content");
            if(!"user".equals(role)&&!"assistant".equals(role))throw new JSONException("role");
            JSONObject item=new JSONObject().put("role",role);
            if(marked&&"user".equals(role)&&t.optBoolean("fixed")&&marks<MAX_MARKS) {
                marks++;
                item.put("content",new JSONArray().put(new JSONObject().put("type","input_text").put("text",text)
                    .put("prompt_cache_breakpoint",new JSONObject().put("mode","explicit"))));
            }else item.put("content",text);
            input.put(item);
        }
        JSONObject body=new JSONObject().put("model",model).put("input",input).put("store",false).put("stream",true);
        // The rest of the message is new every time, so only the marked parts are worth keeping.
        if(marks>0)body.put("prompt_cache_options",new JSONObject().put("mode","explicit"));
        return body.toString();
    }
    /** Counts only, from the completed event. Never any text. */
    static JSONObject tokens(JSONObject event,String marks) throws JSONException {
        JSONObject response=event.optJSONObject("response"),usage=response==null?null:response.optJSONObject("usage");
        JSONObject out=new JSONObject().put("marks",marks);
        if(usage==null)return out;
        JSONObject details=usage.optJSONObject("input_tokens_details");
        return out.put("input",usage.optLong("input_tokens")).put("output",usage.optLong("output_tokens"))
            .put("cached",details==null?0:details.optLong("cached_tokens"));
    }
}
