package de.lucabose.kanjitrainer;

import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Locale;
import java.util.UUID;

@CapacitorPlugin(name = "NativeTts")
public class NativeTtsPlugin extends Plugin {
    private TextToSpeech tts;
    private boolean isReady = false;
    private boolean initFailed = false;
    private boolean japaneseAvailable = false;
    private PluginCall activeCall = null;
    private String activeUtteranceId = null;

    private static class PendingSpeak {
        final PluginCall call;
        final String text;
        final String lang;
        final float rate;
        final float pitch;

        PendingSpeak(PluginCall call, String text, String lang, float rate, float pitch) {
            this.call = call;
            this.text = text;
            this.lang = lang;
            this.rate = rate;
            this.pitch = pitch;
        }
    }

    private PendingSpeak pendingSpeak = null;

    @Override
    public void load() {
        super.load();
        tts = new TextToSpeech(getContext(), status -> {
            PendingSpeak queued;
            synchronized (NativeTtsPlugin.this) {
                if (status == TextToSpeech.SUCCESS && tts != null) {
                    int langRes = tts.setLanguage(Locale.JAPAN);
                    if (langRes == TextToSpeech.LANG_MISSING_DATA || langRes == TextToSpeech.LANG_NOT_SUPPORTED) {
                        langRes = tts.setLanguage(Locale.JAPANESE);
                    }
                    japaneseAvailable = langRes != TextToSpeech.LANG_MISSING_DATA
                        && langRes != TextToSpeech.LANG_NOT_SUPPORTED;
                    tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                        @Override
                        public void onStart(String utteranceId) {
                            // no-op
                        }

                        @Override
                        public void onDone(String utteranceId) {
                            finishActiveCall(utteranceId, true, null);
                        }

                        @Override
                        @Deprecated
                        public void onError(String utteranceId) {
                            finishActiveCall(utteranceId, false, "TTS playback error");
                        }

                        @Override
                        public void onError(String utteranceId, int errorCode) {
                            finishActiveCall(utteranceId, false, "TTS playback error (" + errorCode + ")");
                        }

                        @Override
                        public void onStop(String utteranceId, boolean interrupted) {
                            finishActiveCall(utteranceId, true, null);
                        }
                    });
                    isReady = true;
                    initFailed = false;
                } else {
                    isReady = false;
                    initFailed = true;
                    japaneseAvailable = false;
                }
                queued = pendingSpeak;
                pendingSpeak = null;
            }

            if (queued != null) {
                if (isReady) {
                    executeSpeak(queued.call, queued.text, queued.lang, queued.rate, queued.pitch);
                } else {
                    queued.call.reject("TextToSpeech initialization failed");
                }
            }
        });
    }

    private void finishActiveCall(String utteranceId, boolean ok, String errorMessage) {
        PluginCall callToFinish = null;
        synchronized (this) {
            if (activeCall != null && (activeUtteranceId == null || activeUtteranceId.equals(utteranceId))) {
                callToFinish = activeCall;
                activeCall = null;
                activeUtteranceId = null;
            }
        }
        if (callToFinish != null) {
            if (ok) {
                JSObject ret = new JSObject();
                ret.put("ok", true);
                callToFinish.resolve(ret);
            } else {
                callToFinish.reject(errorMessage != null ? errorMessage : "TTS error");
            }
        }
    }

    private void resolvePreviousActiveCall() {
        PluginCall prev;
        synchronized (this) {
            prev = activeCall;
            activeCall = null;
            activeUtteranceId = null;
        }
        if (prev != null) {
            JSObject ret = new JSObject();
            ret.put("ok", true);
            ret.put("interrupted", true);
            prev.resolve(ret);
        }
    }

    private float clamp(float value, float min, float max) {
        return Math.max(min, Math.min(max, value));
    }

    private void executeSpeak(PluginCall call, String text, String lang, float rate, float pitch) {
        if (tts == null || !isReady) {
            call.reject("TextToSpeech not ready");
            return;
        }
        resolvePreviousActiveCall();

        try {
            if (lang != null && !lang.isEmpty()) {
                Locale target = Locale.forLanguageTag(lang);
                int langRes = tts.setLanguage(target);
                if (langRes == TextToSpeech.LANG_MISSING_DATA || langRes == TextToSpeech.LANG_NOT_SUPPORTED) {
                    tts.setLanguage(Locale.JAPANESE);
                }
            }
            tts.setSpeechRate(clamp(rate, 0.4f, 2.0f));
            tts.setPitch(clamp(pitch, 0.5f, 2.0f));

            String utteranceId = UUID.randomUUID().toString();
            synchronized (this) {
                activeCall = call;
                activeUtteranceId = utteranceId;
            }

            int res = tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, utteranceId);
            if (res == TextToSpeech.ERROR) {
                finishActiveCall(utteranceId, false, "TextToSpeech speak() failed");
            }
        } catch (Exception e) {
            call.reject("TextToSpeech exception: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public void speak(PluginCall call) {
        String text = call.getString("text", "");
        if (text == null || text.trim().isEmpty()) {
            JSObject ret = new JSObject();
            ret.put("ok", false);
            call.resolve(ret);
            return;
        }
        String lang = call.getString("lang", "ja-JP");
        Float rateObj = call.getFloat("rate", 1.0f);
        Float pitchObj = call.getFloat("pitch", 1.0f);
        float rate = clamp(rateObj != null ? rateObj : 1.0f, 0.4f, 2.0f);
        float pitch = clamp(pitchObj != null ? pitchObj : 1.0f, 0.5f, 2.0f);

        synchronized (this) {
            if (initFailed) {
                call.reject("TextToSpeech unavailable on this device");
                return;
            }
            if (!isReady) {
                if (pendingSpeak != null) {
                    JSObject ret = new JSObject();
                    ret.put("ok", true);
                    ret.put("interrupted", true);
                    pendingSpeak.call.resolve(ret);
                }
                pendingSpeak = new PendingSpeak(call, text.trim(), lang, rate, pitch);
                return;
            }
        }

        executeSpeak(call, text.trim(), lang, rate, pitch);
    }

    @PluginMethod
    public void stop(PluginCall call) {
        synchronized (this) {
            if (pendingSpeak != null) {
                JSObject ret = new JSObject();
                ret.put("ok", true);
                ret.put("interrupted", true);
                pendingSpeak.call.resolve(ret);
                pendingSpeak = null;
            }
        }
        resolvePreviousActiveCall();
        if (tts != null) {
            try {
                tts.stop();
            } catch (Exception ignored) {
                // ignore stop errors
            }
        }
        JSObject ret = new JSObject();
        ret.put("ok", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void isAvailable(PluginCall call) {
        JSObject ret = new JSObject();
        synchronized (this) {
            ret.put("ready", isReady);
            ret.put("failed", initFailed);
            ret.put("japaneseAvailable", japaneseAvailable);
        }
        call.resolve(ret);
    }

    @Override
    protected void handleOnDestroy() {
        resolvePreviousActiveCall();
        if (tts != null) {
            try {
                tts.stop();
                tts.shutdown();
            } catch (Exception ignored) {
                // ignore shutdown errors
            }
            tts = null;
        }
        isReady = false;
        super.handleOnDestroy();
    }
}
