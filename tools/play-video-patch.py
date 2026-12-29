"""Only for the branch play-video: the demo app (made-up people) with the real Android service; positions go nowhere."""
import json
def sub(p, a, b):
    s = open(p).read(); assert a in s, (p, a); open(p, 'w').write(s.replace(a, b))
sub('ng/src/app/core/background.ts', "    const key = hex(", """    if (user === 'demo') {
      await this.nearby.start({
        key: 'demo', url: 'https://demo.invalid', api: 'demo', user,
        every: this.place.every(), km: this.place.nearKm(), texts,
      });
      await this.nearby.keepAlive();
      return;
    }
    const key = hex(""")
g = 'ng/src/app/core/demo-groups.ts'
sub(g, 'Наші на трасі', 'Vienna drivers'); sub(g, "'Misha'", "'Tom'"); sub(g, "'Oleh'", "'Jan'")
sub('ng/src/environments/environment.demo.ts', "'uk'", "'en'")
import re
p = 'ng/src/app/core/demo-owner.ts'; t = open(p).read(); n = re.sub(r'(isOwner\(\)[^{]*\{\s*return )true', r'\1false', t); assert n != t; open(p, 'w').write(n)
c = json.load(open('capacitor.config.json')); c.pop('server', None); c['webDir'] = 'ng/dist-demo/browser'
json.dump(c, open('capacitor.config.json', 'w'), indent=2)
