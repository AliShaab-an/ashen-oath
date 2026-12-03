"""One-off wiring edits (enemy registry / shooter / enemies.json) for the new characters."""
import json
from pathlib import Path

R = Path(__file__).resolve().parent.parent


def edit(rel, fn):
    p = R / rel
    s = p.read_text(encoding='utf-8')
    p.write_text(fn(s), encoding='utf-8')


edit('src/entities/enemies/Enemy.ts', lambda s: s.replace("  private currentAnim = '';", "  protected currentAnim = '';"))
edit(
    'src/entities/enemies/registry.ts',
    lambda s: s.replace("import { Shooter } from './Shooter';", "import { Shielder } from './Shielder';\nimport { Shooter } from './Shooter';\nimport { Warden } from './Warden';")
    .replace("  diver: Diver,\n", "  diver: Diver,\n  shielder: Shielder,\n  warden: Warden,\n"),
)


def shooter(s):
    s = s.replace(
        "          this.setAi('aim', cfg.telegraphMs);",
        "          this.setAi('aim', cfg.telegraphMs);\n          this.playAnim('attack', true); // drawing the bow is the telegraph",
    )
    a = s.index("        this.playAnim('idle');\n        // Blink")
    b = s.index("      case 'cooldown'")
    return (
        s[:a]
        + "        if (this.gs.gameTime >= this.stateUntil) {\n          this.fire();\n          this.setAi('cooldown', cfg.cooldownMs);\n        }\n        break;\n      }\n"
        + s[b:]
    )


edit('src/entities/enemies/Shooter.ts', shooter)

p = R / 'src/data/enemies.json'
d = json.loads(p.read_text(encoding='utf-8'))
for e in d:
    if e['id'] == 'cursed_archer':
        e.update(name='Cursed Archer', art='archer', width=12, height=22)
        e.pop('tint', None)
        e['shooter']['telegraphMs'] = 420
        e['shooter']['projectile'].update(width=12, height=4)
    if e['id'] == 'shieldbearer':
        e.update(name='Shieldbearer', art='shield', behavior='shielder', width=16, height=24, sightRange=90)
        e.pop('tint', None)
    if e['id'] == 'hollow_warden':
        e.update(name='Hollow Warden', art='warden', behavior='warden', width=22, height=38,
                 contactDamage=1, chaseSpeed=34, speed=0, sightRange=170, hp=30)
        e.pop('tint', None)
        e.pop('scale', None)
        e['shooter'] = {'telegraphMs': 0, 'cooldownMs': 0, 'projectile': {
            'speed': 115, 'gravity': 0, 'lifetimeMs': 1800, 'damage': 1, 'width': 12, 'height': 12, 'color': '#ff6e28'}}
p.write_text(json.dumps(d, indent=2) + '\n', encoding='utf-8')
print('ok')
