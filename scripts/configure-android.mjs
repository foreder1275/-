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
    <color name="ic_launcher_background">#FFFFFF</color>
</resources>
`,
  'utf8'
);

// Ensure Android launcher name matches mobile app name
const stringsXmlPath = path.join(valuesDir, 'strings.xml');
if (fs.existsSync(stringsXmlPath)) {
  let stringsXml = fs.readFileSync(stringsXmlPath, 'utf8');
  stringsXml = stringsXml
    .replace(/<string name="app_name">[^<]*<\/string>/, '<string name="app_name">YEMC 안전보건 진단 매뉴얼</string>')
    .replace(/<string name="title_activity_main">[^<]*<\/string>/, '<string name="title_activity_main">YEMC 안전보건 진단 매뉴얼</string>');
  fs.writeFileSync(stringsXmlPath, stringsXml, 'utf8');
}

// 5. Write crisp YEMC Vector Drawable adaptive launcher icon (immune to binary PNG corruption)
const drawableDir = path.join(androidDir, 'app/src/main/res/drawable');
const drawableV24Dir = path.join(androidDir, 'app/src/main/res/drawable-v24');
fs.mkdirSync(drawableDir, { recursive: true });
fs.mkdirSync(drawableV24Dir, { recursive: true });

// Remove template background drawable replaced by our pure white color resource
const oldBgDrawable = path.join(drawableDir, 'ic_launcher_background.xml');
if (fs.existsSync(oldBgDrawable)) {
  fs.unlinkSync(oldBgDrawable);
}

const YEMC_ORANGE_PATH =
  'M83.85,43.86 C83.51,43.72 83.19,43.95 82.8,43.71 C80.36,42.2 78.49,39.61 76.14,37.91 C72.36,35.17 67.34,33.93 62.71,34.44 C56.05,35.16 50.39,39.3 44.35,41.89 C42.36,42.74 38.78,44.37 36.61,43.48 C36.06,43.25 35.93,42.79 35.51,42.46 C35.57,41.94 35.4,41.48 35.57,40.94 C36.47,38.16 41.39,35.95 43.29,33.59 C45.38,30.99 43.12,28.79 40.54,28.14 C39.03,27.76 37.46,27.8 35.97,27.37 C48.71,18.97 65.84,20.45 76.69,31.32 C79.29,33.92 83.43,39.17 84.1,42.84 C84.18,43.29 83.85,43.49 83.85,43.86 Z';
const YEMC_GREEN_PATH =
  'M31.81,32.99 C34.34,32.26 36.76,33.86 35.32,36.55 C33.75,39.5 30.55,41.21 29.36,44.48 C28.86,45.85 28.59,47.74 30.01,48.67 C31.72,49.81 34.14,49.19 35.99,48.81 C40.63,47.84 44.89,45.64 49.5,44.56 C52.63,43.82 56.55,44.22 56.97,48.09 C57.36,51.62 55.15,53.99 52.48,55.96 C48.28,59.03 43.13,61.03 39.89,65.26 C35.75,70.67 38.94,75.39 44.96,76.72 C48.02,77.4 51.52,76.74 54.3,78.49 C57.47,80.48 55.46,85.06 52.33,85.81 C48.46,86.74 42.49,84.34 39.08,82.59 C25.89,75.83 19.41,60.43 22.96,46.24 C24.07,41.78 26.87,34.42 31.81,32.99 Z';
const YEMC_BLUE_PATH =
  'M64.68,38.88 C67.28,37.98 70.82,39.5 73.1,40.64 C79.55,43.84 85.07,49.09 85.94,56.53 C86.18,58.53 85.56,60.57 85.1,62.5 C83.56,68.84 79.45,75.26 74.27,79.2 C70.8,81.85 66.99,83.88 62.78,85.07 C61.07,85.56 58.52,86.26 58.24,83.74 C57.89,80.59 65.23,75.69 61.6,72.45 C58.54,69.71 51.26,72.4 47.42,72.09 C44.85,71.88 42.93,69.58 43.78,67 C44.61,64.45 47.56,63.02 49.78,61.96 C54.36,59.76 60.88,58.31 63.71,53.67 C65.94,50 63.41,47.15 62.53,43.57 C62.06,41.63 62.64,39.59 64.68,38.88 Z';

// Solid-color fallback for API 21-23
fs.writeFileSync(
  path.join(drawableDir, 'ic_launcher_foreground.xml'),
  `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="#EE5821"
        android:pathData="${YEMC_ORANGE_PATH}" />
    <path
        android:fillColor="#79B928"
        android:pathData="${YEMC_GREEN_PATH}" />
    <path
        android:fillColor="#0098DA"
        android:pathData="${YEMC_BLUE_PATH}" />
</vector>
`,
  'utf8'
);

// Full-gradient VectorDrawable for Android 7.0+ (API 24+, used by all modern Android adaptive icons)
fs.writeFileSync(
  path.join(drawableV24Dir, 'ic_launcher_foreground.xml'),
  `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:aapt="http://schemas.android.com/aapt"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path android:pathData="${YEMC_ORANGE_PATH}">
        <aapt:attr name="android:fillColor">
            <gradient
                android:startX="35.58"
                android:startY="39.91"
                android:endX="84.04"
                android:endY="29.66"
                android:type="linear">
                <item android:offset="0.0" android:color="#FFE84219" />
                <item android:offset="0.48" android:color="#FFEF732A" />
                <item android:offset="1.0" android:color="#FFF6B24E" />
            </gradient>
        </aapt:attr>
    </path>
    <path android:pathData="${YEMC_GREEN_PATH}">
        <aapt:attr name="android:fillColor">
            <gradient
                android:startX="39.69"
                android:startY="32.99"
                android:endX="39.69"
                android:endY="85.8"
                android:type="linear">
                <item android:offset="0.0" android:color="#FFC6D400" />
                <item android:offset="0.48" android:color="#FF8DBD1F" />
                <item android:offset="1.0" android:color="#FF199E3B" />
            </gradient>
        </aapt:attr>
    </path>
    <path android:pathData="${YEMC_BLUE_PATH}">
        <aapt:attr name="android:fillColor">
            <gradient
                android:startX="64.81"
                android:startY="38.89"
                android:endX="64.81"
                android:endY="85.55"
                android:type="linear">
                <item android:offset="0.0" android:color="#FF22B6EB" />
                <item android:offset="0.52" android:color="#FF009CDD" />
                <item android:offset="1.0" android:color="#FF0084CE" />
            </gradient>
        </aapt:attr>
    </path>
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
