#!/bin/bash
# Runs in the emulator (check-android.yml): does the background service start, survive closing the app, and stop?
# It talks to a small test server on this machine, so nothing reaches the real database.
P=at.tbtransport.app; BAD=0
ok() { if eval "$2"; then echo "PASS $1"; else echo "FAIL $1"; BAD=1; fi; }
running() { adb shell dumpsys activity services $P | grep -q "NearbyService"; }
cat > /tmp/srv.py <<'X'
import http.server
class H(http.server.BaseHTTPRequestHandler):
    def do_POST(s):
        b=s.rfile.read(int(s.headers['content-length'])).decode(); open('/tmp/pings','a').write(s.path+' '+b+chr(10))
        o=b'{"near":[{"id":"z","name":"Slavik","km":12.4}]}'; s.send_response(200); s.send_header('content-length',str(len(o))); s.end_headers(); s.wfile.write(o)
http.server.HTTPServer(('0.0.0.0',8099),H).serve_forever()
X
: > /tmp/pings; python3 /tmp/srv.py >/dev/null 2>&1 &
adb root; sleep 4; adb wait-for-device
adb install -r app-debug.apk
for g in ACCESS_FINE_LOCATION ACCESS_COARSE_LOCATION POST_NOTIFICATIONS; do adb shell pm grant $P android.permission.$g 2>/dev/null; done
adb shell settings put secure location_mode 3
adb logcat -c
for i in $(seq 30); do timeout 10 adb shell ping -c1 -W3 tbtransport.online >/dev/null 2>&1 && break; sleep 3; done; echo "network after $i"; sleep 5
adb shell am start -W -n $P/.MainActivity; sleep 12
# the app runs on tbtransport.online/app and brings the sign-in along from the old address
pip install -q websocket-client >/dev/null 2>&1; python3 tools/check-address.py || BAD=1
adb logcat -c; adb shell am force-stop $P; adb shell pm clear $P; sleep 2
for g in ACCESS_FINE_LOCATION ACCESS_COARSE_LOCATION POST_NOTIFICATIONS; do adb shell pm grant $P android.permission.$g 2>/dev/null; done
adb shell am start -W -n $P/.MainActivity; sleep 12
ok "off by default" "! running"
# an invitation (www/join.html) opens the app, also when it is already running
# (without -W: waiting for an app that is already open can hang)
link() { timeout 60 adb shell am start -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d tbtransport://join/ABC234 $P; sleep 6; }
seen() { timeout 60 adb shell dumpsys activity activities | grep -E 'ResumedActivity' | grep -q "$P/.MainActivity"; }
adb shell input keyevent HOME; sleep 3
ok "app is in the background" "! seen"
link; ok "invitation link opens the running app" "seen"
adb shell am force-stop $P; sleep 2
link; ok "invitation link starts the closed app" "seen"
adb shell am force-stop $P
cat > /tmp/tb_nearby.xml <<X
<?xml version='1.0' encoding='utf-8' standalone='yes' ?>
<map><boolean name="on" value="true" /><string name="key">test</string><string name="url">http://10.0.2.2:8099</string><string name="api">x</string><int name="km" value="50" /><int name="every" value="5" /></map>
X
adb push /tmp/tb_nearby.xml /data/local/tmp/tb_nearby.xml
adb shell "run-as $P mkdir -p shared_prefs; run-as $P cp /data/local/tmp/tb_nearby.xml shared_prefs/tb_nearby.xml"
adb shell am start -W -n $P/.MainActivity; sleep 6
for i in 1 2 3 4 5 6; do adb emu geo fix 16.37$i 48.20$i; sleep 5; done
ok "starts with the app" "running"
ok "is a foreground service of type location" "adb shell dumpsys activity services $P | grep -q 'isForeground=true'"
ok "notification shown" "adb shell dumpsys notification --noredact | grep -q 'tb_nearby_bg'"
adb shell input keyevent HOME; sleep 3
T=$(adb shell am stack list 2>/dev/null | grep $P | grep -o 'taskId=[0-9]*' | head -1 | cut -d= -f2); echo "task $T"
[ -n "$T" ] && adb shell am stack remove $T; sleep 5
ok "app window is gone" "! adb shell dumpsys activity activities | grep -q 'ActivityRecord.*$P/.MainActivity'"
ok "still running after the app was swiped away" "running"
for i in 1 2 3 4; do adb emu geo fix 16.5$i 48.3$i; sleep 5; done
adb logcat -d -s TbNearby:V AndroidRuntime:E | tail -30
cat /tmp/pings
ok "sent the position with the chosen distance" "grep -q '/rest/v1/rpc/tb_ping.*\"p_km\":50' /tmp/pings"
ok "sent once, not at every movement" "[ $(wc -l < /tmp/pings) = 1 ]"
ok "friend-nearby notification shown" "adb shell dumpsys notification --noredact | grep -q 'Slavik'"
adb shell cmd statusbar expand-notifications; sleep 3; adb exec-out screencap -p > shade.png; adb shell cmd statusbar collapse
ok "no crash" "! adb logcat -d -s AndroidRuntime:E | grep -q '$P'"
adb shell am start -W -n $P/.MainActivity; sleep 3
adb shell am startservice -n $P/.NearbyService -a at.tbtransport.app.NEARBY_STOP; sleep 4
ok "stop button" "! running"
adb shell "run-as $P cat shared_prefs/tb_nearby.xml" | grep '"on"'
exit $BAD
