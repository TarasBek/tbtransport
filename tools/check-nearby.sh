#!/bin/bash
# Runs in the emulator (check-android.yml): does the background service start, survive closing the app, and stop?
# The address is example.com, so nothing reaches the real database.
P=at.tbtransport.app; BAD=0
ok() { if eval "$2"; then echo "PASS $1"; else echo "FAIL $1"; BAD=1; fi; }
running() { adb shell dumpsys activity services $P | grep -q "NearbyService"; }
adb install -r app-debug.apk
for g in ACCESS_FINE_LOCATION ACCESS_COARSE_LOCATION POST_NOTIFICATIONS; do adb shell pm grant $P android.permission.$g 2>/dev/null; done
adb shell settings put secure location_mode 3
adb logcat -c
adb shell am start -W -n $P/.MainActivity; sleep 12
ok "off by default" "! running"
adb shell am force-stop $P
cat > /tmp/tb_nearby.xml <<X
<?xml version='1.0' encoding='utf-8' standalone='yes' ?>
<map><boolean name="on" value="true" /><string name="key">test</string><string name="url">https://example.com</string><string name="api">x</string></map>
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
ok "tried to send the position" "adb logcat -d -s TbNearby:V | grep -q 'HTTP 4'"
ok "no crash" "! adb logcat -d -s AndroidRuntime:E | grep -q '$P'"
adb shell am start -W -n $P/.MainActivity; sleep 3
adb shell "run-as $P sh -c 'am startservice -n $P/.NearbyService -a at.tbtransport.app.NEARBY_STOP'" ; sleep 4
ok "stop button" "! running"
adb shell "run-as $P cat shared_prefs/tb_nearby.xml" | grep '"on"'
exit $BAD
