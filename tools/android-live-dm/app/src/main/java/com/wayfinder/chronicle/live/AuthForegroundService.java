package com.wayfinder.chronicle.live;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import java.io.IOException;
import java.net.ServerSocket;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

/** Keeps the existing, same-process loopback listener alive while the external browser is visible.
 * No credentials are stored or passed through service intents. Never restarts an abandoned attempt. */
public final class AuthForegroundService extends Service {
    private static final String CHANNEL="wayfinder-auth";
    private static final int NOTIFICATION=1455;
    private static final AtomicReference<Lease> CURRENT=new AtomicReference<>();
    private Lease active;

    static final class Lease implements AutoCloseable {
        final Context context;
        final ServerSocket socket;
        final String id=UUID.randomUUID().toString();
        final CountDownLatch ready=new CountDownLatch(1);
        volatile boolean running,closed;
        Lease(Context context,ServerSocket socket){this.context=context.getApplicationContext();this.socket=socket;}
        @Override public void close(){
            boolean promoted=running;
            closed=true;running=false;ready.countDown();
            if(CURRENT.compareAndSet(this,null)&&promoted){
                try{context.stopService(new Intent(context,AuthForegroundService.class));}catch(RuntimeException ignored){}
            }
            // If startup has not completed, onStartCommand promotes then stops the stale intent.
        }
        void interrupted(){
            running=false;ready.countDown();
            if(!closed)try{socket.close();}catch(IOException ignored){}
        }
    }

    static Lease start(Context context,ServerSocket socket) throws ChatGptSession.Failure {
        Lease lease=new Lease(context,socket);
        if(!CURRENT.compareAndSet(null,lease))throw new ChatGptSession.Failure("foreground_unavailable");
        try{
            lease.context.startForegroundService(new Intent(lease.context,AuthForegroundService.class).putExtra("lease",lease.id));
            if(!lease.ready.await(5,TimeUnit.SECONDS)||!lease.running||socket.isClosed())throw new ChatGptSession.Failure("foreground_unavailable");
            return lease;
        }catch(InterruptedException e){
            Thread.currentThread().interrupt();lease.close();throw new ChatGptSession.Failure("cancelled");
        }catch(Exception e){
            lease.close();throw new ChatGptSession.Failure("foreground_unavailable");
        }
    }

    @Override public IBinder onBind(Intent intent){return null;}
    @Override public int onStartCommand(Intent intent,int flags,int startId){
        Lease lease=CURRENT.get();
        boolean matches=lease!=null&&intent!=null&&lease.id.equals(intent.getStringExtra("lease"))&&!lease.closed;
        if(matches)active=lease;
        try{
            NotificationManager manager=getSystemService(NotificationManager.class);
            manager.createNotificationChannel(new NotificationChannel(CHANNEL,"ChatGPT connection",NotificationManager.IMPORTANCE_LOW));
            Intent open=new Intent(this,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
            PendingIntent returnToGame=PendingIntent.getActivity(this,0,open,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
            Notification notification=new Notification.Builder(this,CHANNEL)
                .setSmallIcon(android.R.drawable.ic_dialog_info).setContentTitle("Wayfinder connection in progress")
                .setContentText("Return to Wayfinder to finish or cancel the connection.")
                .setContentIntent(returnToGame).setOngoing(true).setOnlyAlertOnce(true).build();
            if(Build.VERSION.SDK_INT>=34)startForeground(NOTIFICATION,notification,ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
            else startForeground(NOTIFICATION,notification);
            if(matches){
                lease.running=true;
                if(lease.closed||CURRENT.get()!=lease){lease.running=false;stopSelf(startId);}
            }else stopSelf(startId);
        }catch(RuntimeException e){
            if(matches)lease.interrupted();stopSelf(startId);
        }finally{if(matches)lease.ready.countDown();}
        return START_NOT_STICKY;
    }
    @Override public void onDestroy(){
        Lease lease=active;
        if(lease!=null){CURRENT.compareAndSet(lease,null);lease.interrupted();}
        stopForeground(STOP_FOREGROUND_REMOVE);
        super.onDestroy();
    }
}
