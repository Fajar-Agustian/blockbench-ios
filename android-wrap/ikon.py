# Dijalankan setelah `cap add android`: dua ikon layar utama lewat activity-alias.
import re, pathlib
main = pathlib.Path('android/app/src/main')
m = main / 'AndroidManifest.xml'
x = m.read_text()
x, n = re.subn(r'<intent-filter>(?:(?!</intent-filter>).)*?category\.LAUNCHER.*?</intent-filter>', '', x, flags=re.S)
assert n == 1, 'intent-filter LAUNCHER tidak ditemukan'
alias = '''<activity-alias android:name=".{0}" android:targetActivity=".MainActivity" android:enabled="{1}" android:exported="true"
    android:icon="@mipmap/{2}" android:roundIcon="@mipmap/{3}" android:label="@string/app_name">
    <intent-filter><action android:name="android.intent.action.MAIN"/><category android:name="android.intent.category.LAUNCHER"/></intent-filter>
</activity-alias>
'''
x = x.replace('</application>', alias.format('IkonDefault', 'true', 'ic_launcher', 'ic_launcher_round') + alias.format('IkonDark', 'false', 'ic_dark', 'ic_dark') + '</application>')
m.write_text(x)
v26 = main / 'res/mipmap-anydpi-v26'
(v26 / 'ic_dark.xml').write_text((v26 / 'ic_launcher.xml').read_text().replace('@mipmap/ic_launcher_foreground', '@mipmap/ic_dark_foreground'))
