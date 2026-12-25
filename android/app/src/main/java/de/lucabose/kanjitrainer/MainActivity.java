package de.lucabose.kanjitrainer;

import android.content.Context;
import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

import java.lang.reflect.Method;
import java.util.List;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        ensureFirebaseAppInitialized();
        registerPlugin(NativeTtsPlugin.class);
        super.onCreate(savedInstanceState);
    }

    private void ensureFirebaseAppInitialized() {
        try {
            Context appCtx = getApplicationContext();
            Class<?> firebaseAppClass = Class.forName("com.google.firebase.FirebaseApp");
            Method getAppsMethod = firebaseAppClass.getMethod("getApps", Context.class);
            List<?> apps = (List<?>) getAppsMethod.invoke(null, appCtx);
            if (apps != null && !apps.isEmpty()) {
                return;
            }

            Class<?> builderClass = Class.forName("com.google.firebase.FirebaseOptions$Builder");
            Object builder = builderClass.getConstructor().newInstance();
            builderClass.getMethod("setProjectId", String.class).invoke(builder, "nihongo-trainer-lb80");
            builderClass.getMethod("setApplicationId", String.class).invoke(
                builder,
                "1:1053152483437:android:0000000000000000000000"
            );
            builderClass.getMethod("setApiKey", String.class).invoke(
                builder,
                "AIzaSyBR17coMzX62oXwQJqUQ7OKo6oenefLfCk"
            );
            builderClass.getMethod("setGcmSenderId", String.class).invoke(builder, "1053152483437");
            Object options = builderClass.getMethod("build").invoke(builder);

            Class<?> optionsClass = Class.forName("com.google.firebase.FirebaseOptions");
            firebaseAppClass.getMethod("initializeApp", Context.class, optionsClass).invoke(
                null,
                appCtx,
                options
            );
        } catch (Throwable ignored) {
            // Best-effort guard; Google Login prompts for APK update if google-services.json is missing
        }
    }
}
