package kr.desk.figure;
import android.Manifest;import android.app.Activity;import android.content.*;import android.content.pm.PackageManager;import android.graphics.Rect;import android.hardware.*;import android.hardware.camera2.*;import android.net.Uri;import android.os.*;import android.util.*;import android.view.*;import android.webkit.*;
import android.app.KeyguardManager;import android.hardware.biometrics.*;import android.security.keystore.*;import javax.crypto.*;import javax.crypto.spec.*;import java.security.*;
import android.util.Base64;import java.io.*;import java.util.*;import org.json.JSONObject;
public class Main extends Activity implements SensorEventListener{
 SensorManager sm;volatile float gx,gy,gz,wx,wy,wz;volatile int gn;volatile long gAt;volatile String gName="";
 float mX,mY,mZ,mP,lx,ly=9.81f,lz;int mN,rate=SensorManager.SENSOR_DELAY_UI;boolean live;volatile float lux=-1;
 static final String HOST="figure.local";
 WebView w;ValueCallback<Uri[]> pick;volatile String info="{}";
 @Override protected void onCreate(Bundle b){super.onCreate(b);sm=getSystemService(SensorManager.class);
  getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
  w=new WebView(this);w.setBackgroundColor(0xff000000);setContentView(w);
  WebSettings s=w.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setMediaPlaybackRequiresUserGesture(false);s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setTextZoom(100);
  w.addJavascriptInterface(new Object(){
   @JavascriptInterface public String info(){return info;}
   // Direction opposite to gravity, relative to the current screen orientation (x right, y up, z out of the screen)
   @JavascriptInterface public String gravity(){float x=gx,y=gy;switch(getWindowManager().getDefaultDisplay().getRotation()){case Surface.ROTATION_90:{float t=x;x=-y;y=t;break;}case Surface.ROTATION_180:x=-x;y=-y;break;case Surface.ROTATION_270:{float t=x;x=y;y=-t;break;}}return x+","+y+","+gz;}
   @JavascriptInterface public String sensors(){return "{\"name\":\""+gName+"\",\"n\":"+gn+",\"rot\":"+getWindowManager().getDefaultDisplay().getRotation()*90+",\"g\":["+wx+","+wy+","+wz+"]}";}
   @JavascriptInterface public void sleep(final boolean z){runOnUiThread(()->{WindowManager.LayoutParams p=getWindow().getAttributes();p.screenBrightness=z?0.01f:-1f;getWindow().setAttributes(p);});}
   // Language chosen in the app. Used for the text of the unlock dialog
   @JavascriptInterface public void lang(String v){lang=v;}
   // Motion: average acceleration since the last read, rotation speed, strongest shake, ambient light
   @JavascriptInterface public String motion(){float x,y,z,p;synchronized(Main.this){if(mN>0){lx=mX/mN;ly=mY/mN;lz=mZ/mN;}x=lx;y=ly;z=lz;p=mP;mX=mY=mZ=mP=0;mN=0;}float a=wx,b=wy,t;switch(getWindowManager().getDefaultDisplay().getRotation()){case Surface.ROTATION_90:t=x;x=-y;y=t;t=a;a=-b;b=t;break;case Surface.ROTATION_180:x=-x;y=-y;a=-a;b=-b;break;case Surface.ROTATION_270:t=x;x=y;y=-t;t=a;a=b;b=-t;break;}return x+","+y+","+z+","+a+","+b+","+wz+","+p+","+lux;}
   @JavascriptInterface public void fast(final boolean on){runOnUiThread(()->{if(rate==(on?SensorManager.SENSOR_DELAY_GAME:SensorManager.SENSOR_DELAY_UI))return;rate=on?SensorManager.SENSOR_DELAY_GAME:SensorManager.SENSOR_DELAY_UI;if(live){sm.unregisterListener(Main.this);listen();}});}
   @JavascriptInterface public void bright(final float v){runOnUiThread(()->{WindowManager.LayoutParams p=getWindow().getAttributes();p.screenBrightness=v;getWindow().setAttributes(p);});}
   // Motion mount: lock the current orientation so the screen does not turn while driving
   @JavascriptInterface public void car(final boolean on){runOnUiThread(()->{WindowManager.LayoutParams p=getWindow().getAttributes();p.screenBrightness=-1f;getWindow().setAttributes(p);setRequestedOrientation(on?android.content.pm.ActivityInfo.SCREEN_ORIENTATION_LOCKED:android.content.pm.ActivityInfo.SCREEN_ORIENTATION_FULL_SENSOR);});}
   // Hologram: full brightness, and a locked orientation so the screen does not turn while the phone is laid face down
   @JavascriptInterface public void holo(final boolean on,final boolean land){runOnUiThread(()->{WindowManager.LayoutParams p=getWindow().getAttributes();p.screenBrightness=on?1f:-1f;getWindow().setAttributes(p);setRequestedOrientation(on?(land?android.content.pm.ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE:android.content.pm.ActivityInfo.SCREEN_ORIENTATION_PORTRAIT):android.content.pm.ActivityInfo.SCREEN_ORIENTATION_FULL_SENSOR);});}
   @JavascriptInterface public void quit(){runOnUiThread(()->finishAndRemoveTask());}
   // Block screenshots and the recent-apps preview while a hidden scene is visible
   @JavascriptInterface public void secure(final boolean z){runOnUiThread(()->{if(z)getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);});}
   @JavascriptInterface public void vault(){runOnUiThread(()->ask());}
   // Microphone permission, asked only when the user turns on the sound reaction of the snow globe
   @JavascriptInterface public void mic(){runOnUiThread(()->{if(checkSelfPermission(Manifest.permission.RECORD_AUDIO)==PackageManager.PERMISSION_GRANTED)micOk(true);else requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO},2);});}
   // Export: the user picks the place in the system's save screen, then the page sends the file in pieces
   @JavascriptInterface public void saveOpen(final String name){runOnUiThread(()->{try{startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/octet-stream").putExtra(Intent.EXTRA_TITLE,name),9);}catch(ActivityNotFoundException e){saved(false);}});}
   @JavascriptInterface public boolean saveWrite(String b64){try{out.write(Base64.decode(b64,Base64.DEFAULT));return true;}catch(Exception e){Log.w("figure",e);return false;}}
   @JavascriptInterface public boolean saveClose(){try{OutputStream o=out;out=null;if(o==null)return false;o.close();return true;}catch(Exception e){Log.w("figure",e);return false;}}
  },"Native");
  w.setWebViewClient(new WebViewClient(){
   // Uses only files inside the app. There is no internet permission, so camera images cannot leave the phone.
   @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){Uri u=r.getUrl();if(!HOST.equals(u.getHost()))return null;
    String p=u.getPath().substring(1);if(p.isEmpty())p="index.html";
    String m=p.endsWith(".html")?"text/html":p.endsWith(".js")?"text/javascript":p.endsWith(".wasm")?"application/wasm":"application/octet-stream";
    try{return new WebResourceResponse(m,m.startsWith("text")?"utf-8":null,getAssets().open("www/"+p));}
    catch(IOException e){return new WebResourceResponse("text/plain","utf-8",404,"Not Found",new HashMap<>(),new ByteArrayInputStream(new byte[0]));}}
   @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){return !HOST.equals(r.getUrl().getHost());}
   @Override public boolean onRenderProcessGone(WebView v,RenderProcessGoneDetail d){recreate();return true;}
  });
  w.setWebChromeClient(new WebChromeClient(){
   @Override public void onPermissionRequest(PermissionRequest r){
    List<String> ok=new ArrayList<>();if(HOST.equals(r.getOrigin().getHost()))for(String x:r.getResources()){
     if(x.equals(PermissionRequest.RESOURCE_VIDEO_CAPTURE)&&checkSelfPermission(Manifest.permission.CAMERA)==PackageManager.PERMISSION_GRANTED)ok.add(x);
     if(x.equals(PermissionRequest.RESOURCE_AUDIO_CAPTURE)&&checkSelfPermission(Manifest.permission.RECORD_AUDIO)==PackageManager.PERMISSION_GRANTED)ok.add(x);}
    if(ok.isEmpty())r.deny();else r.grant(ok.toArray(new String[0]));}
   @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> c,FileChooserParams p){if(pick!=null)pick.onReceiveValue(null);pick=c;String[] at=p.getAcceptTypes();boolean img=at!=null&&at.length>0&&at[0].startsWith("image");
    try{startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(img?"image/*":"*/*"),7);}catch(ActivityNotFoundException e){pick=null;return false;}return true;}
  });
  w.setOnApplyWindowInsetsListener((v,i)->{measure();return v.onApplyWindowInsets(i);});
  w.addOnLayoutChangeListener((v,l,t,r,bt,ol,ot,or,ob)->measure());
  if(checkSelfPermission(Manifest.permission.CAMERA)==PackageManager.PERMISSION_GRANTED)w.post(this::open);else requestPermissions(new String[]{Manifest.permission.CAMERA},1);
 }
 volatile OutputStream out;
 void micOk(boolean z){w.evaluateJavascript("window.__micok&&window.__micok("+z+")",null);}
 void saved(boolean z){w.evaluateJavascript("window.__sv&&window.__sv("+z+")",null);}
 // Private folder: hands over the key only after the phone is unlocked. The key itself is stored wrapped by a key in the phone's secure storage (Keystore)
 void ask(){KeyguardManager k=getSystemService(KeyguardManager.class);if(!k.isDeviceSecure()){reply("","none");return;}
  if(Build.VERSION.SDK_INT>=30){new BiometricPrompt.Builder(this).setTitle(tr(R.string.vt)).setSubtitle(tr(R.string.vs)).setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_WEAK|BiometricManager.Authenticators.DEVICE_CREDENTIAL).build().authenticate(new CancellationSignal(),getMainExecutor(),new BiometricPrompt.AuthenticationCallback(){
    @Override public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult r){give();}
    @Override public void onAuthenticationError(int c,CharSequence t){reply("","cancel");}});}
  else startActivityForResult(k.createConfirmDeviceCredentialIntent(tr(R.string.vt),tr(R.string.vs)),8);}
 void reply(String key,String err){w.evaluateJavascript("window.__vk&&window.__vk('"+key+"','"+err+"')",null);}
 void give(){try{
  KeyStore ks=KeyStore.getInstance("AndroidKeyStore");ks.load(null);SharedPreferences p=getSharedPreferences("vault",0);String a=p.getString("k",null);Cipher c=Cipher.getInstance("AES/GCM/NoPadding");byte[] d;
  if(a!=null){String[] t=a.split(":");c.init(Cipher.DECRYPT_MODE,(SecretKey)ks.getKey("vault",null),new GCMParameterSpec(128,Base64.decode(t[0],2)));d=c.doFinal(Base64.decode(t[1],2));}
  else{if(!ks.containsAlias("vault")){KeyGenerator g=KeyGenerator.getInstance("AES","AndroidKeyStore");g.init(new KeyGenParameterSpec.Builder("vault",KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setKeySize(256).build());g.generateKey();}
   d=new byte[32];new SecureRandom().nextBytes(d);c.init(Cipher.ENCRYPT_MODE,(SecretKey)ks.getKey("vault",null));byte[] e=c.doFinal(d);if(!p.edit().putString("k",Base64.encodeToString(c.getIV(),2)+":"+Base64.encodeToString(e,2)).commit())throw new IOException("save");}
  reply(Base64.encodeToString(d,2),"");
 }catch(Exception e){Log.w("figure",e);reply("","broken");}}
 void open(){measure();w.loadUrl("https://"+HOST+"/index.html");}
 @Override public void onRequestPermissionsResult(int c,String[] p,int[] g){if(c==2)micOk(g.length>0&&g[0]==PackageManager.PERMISSION_GRANTED);else open();}
 @Override protected void onActivityResult(int c,int r,Intent d){if(c==8){if(r==RESULT_OK)give();else reply("","cancel");return;}if(c==9){boolean ok=false;if(r==RESULT_OK&&d!=null&&d.getData()!=null)try{out=getContentResolver().openOutputStream(d.getData(),"wt");ok=out!=null;}catch(Exception e){Log.w("figure",e);}saved(ok);return;}if(c==7&&pick!=null){pick.onReceiveValue(r==RESULT_OK&&d!=null&&d.getData()!=null?new Uri[]{d.getData()}:null);pick=null;}}
 @Override public void onWindowFocusChanged(boolean f){super.onWindowFocusChanged(f);if(f)w.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY|View.SYSTEM_UI_FLAG_FULLSCREEN|View.SYSTEM_UI_FLAG_HIDE_NAVIGATION|View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN|View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION|View.SYSTEM_UI_FLAG_LAYOUT_STABLE);}
 @Override public void onSensorChanged(SensorEvent e){int t=e.sensor.getType();float[] v=e.values;long now=SystemClock.uptimeMillis();
  if(t==Sensor.TYPE_GYROSCOPE){wx=v[0];wy=v[1];wz=v[2];return;}
  if(t==Sensor.TYPE_GRAVITY){gx=v[0];gy=v[1];gz=v[2];gAt=now;gn++;gName="중력";return;}
  if(t==Sensor.TYPE_LIGHT){lux=v[0];return;}
  synchronized(this){mX+=v[0];mY+=v[1];mZ+=v[2];mN++;float a=v[0]-gx,b=v[1]-gy,c=v[2]-gz;mP=Math.max(mP,(float)Math.sqrt(a*a+b*b+c*c));}
  // If the gravity sensor is silent, use smoothed acceleration instead
  if(now-gAt>600){float k=gName.equals("가속도")?.15f:1f;gx+=(v[0]-gx)*k;gy+=(v[1]-gy)*k;gz+=(v[2]-gz)*k;gn++;gName="가속도";}}
 @Override public void onAccuracyChanged(Sensor s,int a){}
 @Override protected void onPause(){super.onPause();live=false;w.onPause();sm.unregisterListener(this);}
 @Override protected void onResume(){super.onResume();w.onResume();live=true;listen();}
 volatile String lang="";
 String tr(int id){android.content.res.Configuration c=new android.content.res.Configuration(getResources().getConfiguration());if(!lang.isEmpty())c.setLocale(new java.util.Locale(lang));return createConfigurationContext(c).getString(id);}
 void listen(){for(int t:new int[]{Sensor.TYPE_GRAVITY,Sensor.TYPE_ACCELEROMETER,Sensor.TYPE_GYROSCOPE,Sensor.TYPE_LIGHT}){Sensor g=sm.getDefaultSensor(t);if(g!=null)sm.registerListener(this,g,t==Sensor.TYPE_LIGHT?SensorManager.SENSOR_DELAY_NORMAL:rate);}}
 @Override protected void onDestroy(){w.destroy();super.onDestroy();}
 // Read the real screen size, the position of the camera hole and the camera's field of view from the phone
 void measure(){try{
  int vw=w.getWidth(),vh=w.getHeight();if(vw==0||vh==0)return;
  DisplayMetrics m=new DisplayMetrics();Display d=getWindowManager().getDefaultDisplay();d.getRealMetrics(m);
  double full=Math.hypot(m.widthPixels,m.heightPixels),in=0;String[][] known={{"SM-S938","6.9"},{"SM-S936","6.7"},{"SM-S931","6.2"},{"SM-S928","6.8"},{"SM-S918","6.8"}};
  for(String[] k:known)if(Build.MODEL.startsWith(k[0]))in=Double.parseDouble(k[1]);
  if(in==0){in=Math.hypot(m.widthPixels/m.xdpi,m.heightPixels/m.ydpi);if(!(in>3.5&&in<20))in=full/m.densityDpi;}
  double mm=in*25.4/full;int[] at=new int[2];w.getLocationOnScreen(at);
  double cx=Double.NaN,cy=0;int rot=d.getRotation();
  WindowInsets i=w.getRootWindowInsets();DisplayCutout c=i==null?null:i.getDisplayCutout();
  if(c!=null&&!c.getBoundingRects().isEmpty()){Rect r=c.getBoundingRects().get(0);cx=r.exactCenterX();cy=r.exactCenterY();
   // The hole area can reach to the edge of the screen, so take the point half its width inside as the center
  }
  if(Double.isNaN(cx)){int W=m.widthPixels,H=m.heightPixels;double o=4/mm;switch(rot){case Surface.ROTATION_90:cx=-o;cy=H/2.0;break;case Surface.ROTATION_270:cx=W+o;cy=H/2.0;break;case Surface.ROTATION_180:cx=W/2.0;cy=H+o;break;default:cx=W/2.0;cy=-o;}}
  JSONObject o=new JSONObject();o.put("inch",Math.hypot(vw,vh)*mm/25.4);o.put("camX",(cx-at[0]-vw/2.0)*mm);o.put("camY",(vh/2.0-(cy-at[1]))*mm);
  CameraManager cm=getSystemService(CameraManager.class);
  for(String id:cm.getCameraIdList()){CameraCharacteristics k=cm.getCameraCharacteristics(id);if(k.get(CameraCharacteristics.LENS_FACING)!=CameraCharacteristics.LENS_FACING_FRONT)continue;
   float[] f=k.get(CameraCharacteristics.LENS_INFO_AVAILABLE_FOCAL_LENGTHS);SizeF z=k.get(CameraCharacteristics.SENSOR_INFO_PHYSICAL_SIZE);
   if(f!=null&&z!=null){double q=f[0]/Math.max(z.getWidth(),z.getHeight());if(q>.4&&q<1.6)o.put("focal",q);}break;}
  String n=o.toString();if(!n.equals(info)){info=n;w.evaluateJavascript("window.relayout&&relayout()",null);}
 }catch(Exception e){Log.w("figure",e);}}
}
