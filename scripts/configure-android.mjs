import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const androidDir = path.join(rootDir, 'android');

if (!fs.existsSync(androidDir)) {
  throw new Error('android directory does not exist. Run "npx cap add android" first.');
}

// 1. Update app/build.gradle versionName to match package.json
const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
const appVersion = pkg.version || '1.0.0';
const appBuildGradlePath = path.join(androidDir, 'app/build.gradle');
let appBuildGradle = fs.readFileSync(appBuildGradlePath, 'utf8');
appBuildGradle = appBuildGradle.replace(
  /versionName\s+"[^"]+"/,
  `versionName "${appVersion}"`
);
fs.writeFileSync(appBuildGradlePath, appBuildGradle, 'utf8');

// 2. Make root build.gradle compatible with Gradle 8.x & 9.x
const rootBuildGradlePath = path.join(androidDir, 'build.gradle');
let rootBuildGradle = fs.readFileSync(rootBuildGradlePath, 'utf8');
rootBuildGradle = rootBuildGradle.replace(
  /delete\s+rootProject\.buildDir/,
  'delete rootProject.layout.buildDirectory'
);
fs.writeFileSync(rootBuildGradlePath, rootBuildGradle, 'utf8');

// 3. Ensure sufficient Gradle JVM heap and UTF-8 encoding
const gradlePropsPath = path.join(androidDir, 'gradle.properties');
let gradleProps = fs.readFileSync(gradlePropsPath, 'utf8');
if (/^org\.gradle\.jvmargs=.*/m.test(gradleProps)) {
  gradleProps = gradleProps.replace(
    /^org\.gradle\.jvmargs=.*/m,
    'org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8'
  );
} else {
  gradleProps += '\norg.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8\n';
}
fs.writeFileSync(gradlePropsPath, gradleProps, 'utf8');

// 4. Apply Deep Navy (#1E3A8A) & Safety Amber (#F59E0B) theme colors
const valuesDir = path.join(androidDir, 'app/src/main/res/values');
fs.mkdirSync(valuesDir, { recursive: true });

fs.writeFileSync(
  path.join(valuesDir, 'colors.xml'),
  `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="colorPrimary">#1E3A8A</color>
    <color name="colorPrimaryDark">#172554</color>
    <color name="colorAccent">#F59E0B</color>
</resources>
`,
  'utf8'
);

fs.writeFileSync(
  path.join(valuesDir, 'ic_launcher_background.xml'),
  `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#1E3A8A</color>
</resources>
`,
  'utf8'
);

// 5. Write crisp Vector Drawable adaptive launcher icon (immune to binary PNG corruption)
const drawableDir = path.join(androidDir, 'app/src/main/res/drawable');
fs.mkdirSync(drawableDir, { recursive: true });

// Remove template drawables that are replaced by our color + vector adaptive icon
for (const oldFile of [
  path.join(androidDir, 'app/src/main/res/drawable-v24/ic_launcher_foreground.xml'),
  path.join(drawableDir, 'ic_launcher_background.xml'),
]) {
  if (fs.existsSync(oldFile)) {
    fs.unlinkSync(oldFile);
  }
}

fs.writeFileSync(
  path.join(drawableDir, 'ic_launcher_foreground.xml'),
  `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <!-- Safety Shield Outline -->
    <path
        android:fillColor="#26FFFFFF"
        android:strokeColor="#FFFFFF"
        android:strokeWidth="2.4"
        android:strokeLineJoin="round"
        android:pathData="M54,22 L76,30.8 L76,49.5 C76,64.6 66.6,75.6 54,79.8 C41.4,75.6 32,64.6 32,49.5 L32,30.8 Z" />
    <!-- Document Card -->
    <path
        android:fillColor="#FFFFFF"
        android:pathData="M43,35 L65,35 C66.7,35 68,36.3 68,38 L68,63 C68,64.7 66.7,66 65,66 L43,66 C41.3,66 40,64.7 40,63 L40,38 C40,36.3 41.3,35 43,35 Z" />
    <!-- Amber Clipboard Header -->
    <path
        android:fillColor="#F59E0B"
        android:pathData="M48,32 L60,32 C61.2,32 62.2,33 62.2,34.2 C62.2,35.4 61.2,36.4 60,36.4 L48,36.4 C46.8,36.4 45.8,35.4 45.8,34.2 C45.8,33 46.8,32 48,32 Z" />
    <!-- Checklist Lines -->
    <path
        android:fillColor="#381E3A8A"
        android:pathData="M45,42 L63,42 L63,44.5 L45,44.5 Z" />
    <path
        android:fillColor="#381E3A8A"
        android:pathData="M45,47.5 L59,47.5 L59,50 L45,50 Z" />
    <!-- Safety Amber Checkmark Badge -->
    <path
        android:fillColor="#F59E0B"
        android:strokeColor="#FFFFFF"
        android:strokeWidth="2"
        android:pathData="M61,51 C65.7,51 69.5,54.8 69.5,59.5 C69.5,64.2 65.7,68 61,68 C56.3,68 52.5,64.2 52.5,59.5 C52.5,54.8 56.3,51 61,51 Z" />
    <path
        android:fillColor="#00000000"
        android:strokeColor="#0F172A"
        android:strokeWidth="2.4"
        android:strokeLineCap="round"
        android:strokeLineJoin="round"
        android:pathData="M57.2,59.5 L59.8,62.2 L65.2,56.6" />
</vector>
`,
  'utf8'
);

const anyDpiDir = path.join(androidDir, 'app/src/main/res/mipmap-anydpi-v26');
fs.mkdirSync(anyDpiDir, { recursive: true });
const adaptiveIconXml = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background"/>
    <foreground android:drawable="@drawable/ic_launcher_foreground"/>
</adaptive-icon>
`;
fs.writeFileSync(path.join(anyDpiDir, 'ic_launcher.xml'), adaptiveIconXml, 'utf8');
fs.writeFileSync(path.join(anyDpiDir, 'ic_launcher_round.xml'), adaptiveIconXml, 'utf8');

// 6. Ensure FileProvider paths cover external files and cache directories
const xmlDir = path.join(androidDir, 'app/src/main/res/xml');
fs.mkdirSync(xmlDir, { recursive: true });
fs.writeFileSync(
  path.join(xmlDir, 'file_paths.xml'),
  `<?xml version="1.0" encoding="utf-8"?>
<paths xmlns:android="http://schemas.android.com/apk/res/android">
    <external-path name="my_images" path="." />
    <external-files-path name="my_external_files" path="." />
    <cache-path name="my_cache_images" path="." />
</paths>
`,
  'utf8'
);

// 7. Register native AndroidDownloadBridge in MainActivity.java so PDF/form downloads
//    work reliably inside the Capacitor Android WebView (saves directly to Downloads folder).
const mainActivityPath = path.join(
  androidDir,
  'app/src/main/java/kr/co/yemc/safetymanual/MainActivity.java'
);
fs.mkdirSync(path.dirname(mainActivityPath), { recursive: true });
fs.writeFileSync(
  mainActivityPath,
  `package kr.co.yemc.safetymanual;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.widget.Toast;
import androidx.activity.OnBackPressedCallback;
import androidx.core.content.FileProvider;
import com.getcapacitor.BridgeActivity;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (this.bridge != null && this.bridge.getWebView() != null) {
            WebView webView = this.bridge.getWebView();
            webView.addJavascriptInterface(new AndroidDownloadBridge(), "AndroidNativeDownload");
            webView.setDownloadListener((url, userAgent, contentDisposition, mimeType, contentLength) -> {
                if (url != null && (url.startsWith("http://") || url.startsWith("https://"))) {
                    try {
                        Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                        startActivity(intent);
                    } catch (Exception ignored) {
                        // Handled by JS AndroidNativeDownload bridge
                    }
                }
            });
        }

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (bridge != null && bridge.getWebView() != null) {
                    bridge.getWebView().evaluateJavascript(
                        "(function(){ return typeof window.__yemcHandleBack === 'function' ? window.__yemcHandleBack() : 'exit'; })()",
                        value -> {
                            if ("\\"exit\\"".equals(value) || "exit".equals(value)) {
                                finish();
                            }
                        }
                    );
                } else {
                    finish();
                }
            }
        });
    }

    private class AndroidDownloadBridge {
        @JavascriptInterface
        public String saveBase64File(String base64Data, String fileName, String mimeType) {
            try {
                String safeName = (fileName == null || fileName.trim().isEmpty())
                    ? "document.pdf"
                    : fileName.trim().replaceAll("[\\\\\\\\/:*?\\"<>|]", "_");
                String safeMime = (mimeType == null || mimeType.trim().isEmpty())
                    ? "application/pdf"
                    : mimeType.trim();

                String cleanBase64 = base64Data == null ? "" : base64Data;
                int commaIdx = cleanBase64.indexOf(',');
                if (cleanBase64.startsWith("data:") && commaIdx >= 0) {
                    cleanBase64 = cleanBase64.substring(commaIdx + 1);
                }

                byte[] bytes = Base64.decode(cleanBase64, Base64.DEFAULT);
                Uri savedUri = null;

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    ContentResolver resolver = getContentResolver();
                    ContentValues values = new ContentValues();
                    values.put(MediaStore.Downloads.DISPLAY_NAME, safeName);
                    values.put(MediaStore.Downloads.MIME_TYPE, safeMime);
                    values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                    values.put(MediaStore.Downloads.IS_PENDING, 1);

                    savedUri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                    if (savedUri == null) {
                        return "error:MediaStore insert returned null";
                    }

                    try (OutputStream out = resolver.openOutputStream(savedUri)) {
                        if (out == null) {
                            return "error:Unable to open output stream";
                        }
                        out.write(bytes);
                        out.flush();
                    }

                    ContentValues completed = new ContentValues();
                    completed.put(MediaStore.Downloads.IS_PENDING, 0);
                    resolver.update(savedUri, completed, null, null);
                } else {
                    File downloadsDir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
                    if (downloadsDir == null) {
                        downloadsDir = getFilesDir();
                    }
                    if (!downloadsDir.exists()) {
                        downloadsDir.mkdirs();
                    }
                    File outFile = new File(downloadsDir, safeName);
                    try (FileOutputStream fos = new FileOutputStream(outFile)) {
                        fos.write(bytes);
                        fos.flush();
                    }
                    savedUri = FileProvider.getUriForFile(
                        MainActivity.this,
                        getPackageName() + ".fileprovider",
                        outFile
                    );
                }

                final Uri finalUri = savedUri;
                final String displayName = safeName;
                final String finalMime = safeMime;

                runOnUiThread(() -> {
                    Toast.makeText(
                        MainActivity.this,
                        "다운로드 폴더에 저장되었습니다: " + displayName,
                        Toast.LENGTH_LONG
                    ).show();
                    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q && finalUri != null) {
                        try {
                            Intent viewIntent = new Intent(Intent.ACTION_VIEW);
                            viewIntent.setDataAndType(finalUri, finalMime);
                            viewIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                            startActivity(Intent.createChooser(viewIntent, displayName));
                        } catch (Exception ignored) {
                            // File is saved; user can open from Downloads/Files
                        }
                    }
                });

                return "ok";
            } catch (Exception e) {
                final String errMsg = e.getMessage() != null ? e.getMessage() : "unknown error";
                runOnUiThread(() -> Toast.makeText(
                    MainActivity.this,
                    "파일 저장 실패: " + errMsg,
                    Toast.LENGTH_LONG
                ).show());
                return "error:" + errMsg;
            }
        }
    }
}
`,
  'utf8'
);

console.log(`Configured Android project cleanly (versionName=${appVersion}).`);
