// Offline projection from the committed complete source archive. Never fetches upstream.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const selectors=new Set(["acrobatics","arcana","athletics","crafting","deception","diplomacy","intimidation","medicine","nature","occultism","performance","religion","society","stealth","survival","thievery","perception"]);
const eligible=rule=>rule?.key==='FlatModifier'&&rule.type==='item'&&Number.isSafeInteger(rule.value)&&rule.value!==0&&rule.ignored!==true&&typeof rule.selector==='string'&&selectors.has(rule.selector)&&(!Object.hasOwn(rule,'predicate')||Array.isArray(rule.predicate)&&rule.predicate.length===0)&&Object.keys(rule).every(k=>['key','selector','type','value','predicate','ignored'].includes(k));
// Exact reviewed passive clauses whose source representation is an array
// or has a display/identity slug. No new runtime selector or effect lifecycle.
const reviewed={
  "equipment:0BpLj6rmLsC8LMbd": {"key":"FlatModifier","selector":["thievery"],"type":"item","value":2},
  "equipment:64mxKuxc9k98FkUi": {"key":"FlatModifier","selector":["athletics"],"type":"item","value":2},
  "equipment:DdxmBp8ULtLESATE": {"key":"FlatModifier","selector":["thievery"],"type":"item","value":1},
  "equipment:GWaTch1J0tPjoi8s": {"key":"FlatModifier","selector":"religion","type":"item","value":2,"slug":"culstist-cowl-religion"},
  "equipment:RgftC5CQWI57S2RD": {"key":"FlatModifier","selector":["diplomacy"],"type":"item","value":1},
  "equipment:Rr7dAVnfpnnQPAWh": {"key":"FlatModifier","selector":["athletics","acrobatics"],"type":"item","value":2},
  "equipment:Ysc1veyg9sluzVfe": {"key":"FlatModifier","selector":["deception"],"type":"item","value":1},
  "equipment:bqUAjBYBI3Avb1hf": {"key":"FlatModifier","selector":"religion","type":"item","value":1,"slug":"culstist-cowl-religion"},
  "equipment:38O6OrDAFq8K6buR": {"key":"FlatModifier","selector":["intimidation"],"type":"item","value":2},
  "equipment:7TnsMvO8tbvKjzzg": {"key":"FlatModifier","selector":["diplomacy"],"type":"item","value":2},
  "equipment:W4BRklZIp5c3Nv77": {"key":"FlatModifier","selector":["diplomacy"],"type":"item","value":3},
  "equipment:uKB9FBAoAsj46UgA": {"key":"FlatModifier","selector":"religion","type":"item","value":3,"slug":"culstist-cowl-religion"},
  "equipment:uj09q6x8wPAZcMs9": {"key":"FlatModifier","selector":["athletics","acrobatics"],"type":"item","value":3},
};
// Exact contextual clauses. Scope is a reviewed runtime action/sense token, not a general skill bonus.
const scopedReviewed={
  "equipment:SoafdwQVWhs26qsk": [{"index":0,"selectors":["society"],"partial":true,"source":{"key":"FlatModifier","selector":["society","warfare-lore"],"type":"item","value":1}}],
  "equipment:KpXVjLp5JroHDz4v": [{"index":0,"selectors":["survival"],"partial":true,"source":{"key":"FlatModifier","selector":["sailing-lore","survival"],"type":"item","value":1}}],
  "equipment:kcPeStVvCJDa29XD": [{"index":0,"selectors":["survival"],"partial":true,"source":{"key":"FlatModifier","selector":["sailing-lore","survival"],"type":"item","value":2}}],
  "equipment:Hrz5Uv7wG4UZCR4F": [{"index":0,"selectors":["intimidation"],"partial":true,"source":{"key":"FlatModifier","selector":["intimidation","sailing-lore"],"type":"item","value":2}}],
  "equipment:LuW0KcoGUJ49dFCJ": [{"index":1,"actions":["high-jump","long-jump"],"source":{"key":"FlatModifier","predicate":[{"or":["action:long-jump","action:high-jump"]}],"selector":"athletics","slug":"kinburis-sandals-of-bounding","type":"item","value":1}}],
  "equipment:nLvP7U50hLqz26Uy": [{"index":0,"actions":["disable-a-device","pick-a-lock"],"source":{"key":"FlatModifier","predicate":[{"or":["action:disable-a-device","action:pick-a-lock"]}],"selector":"thievery","type":"item","value":2}}],
  "equipment:Wkm2VYPsfGjWBtQe": [{"index":0,"actions":["disable-a-device","pick-a-lock"],"source":{"key":"FlatModifier","predicate":[{"or":["action:disable-a-device","action:pick-a-lock"]}],"selector":"thievery","type":"item","value":3}}],
  "equipment:SxyhYuj3sl4CIxwJ": [{"index":1,"actions":["coerce"],"source":{"key":"FlatModifier","predicate":["action:coerce"],"selector":["intimidation"],"type":"item","value":2}}],
  "equipment:OKJYb2UuJ1aAKlJ3": [{"index":0,"actions":["make-an-impression"],"source":{"key":"FlatModifier","predicate":["action:make-an-impression"],"selector":["diplomacy"],"type":"item","value":2}}],
  "equipment:hXcKRAMkiaZSUvEh": [{"index":0,"actionsBySelector":{"athletics":["climb"],"thievery":["disable-device","disable-a-device","pick-a-lock"]},"source":{"key":"FlatModifier","predicate":[{"or":["action:climb","action:disable-device","action:disable-a-device","action:pick-a-lock"]}],"selector":["athletics","thievery"],"type":"item","value":3}}],
  "equipment:V9iVPhIk980GT6A2": [{"index":0,"actions":["craft","earn-income","repair"],"source":{"key":"FlatModifier","label":"Inexplicable Apparatus (craft, earn income, repair)","predicate":[{"or":["action:craft","action:earn-income","action:repair"]}],"selector":"crafting","type":"item","value":3}}],
  "equipment:at6rKBw85IkdbmOO": [{"index":1,"actions":["high-jump","long-jump"],"source":{"key":"FlatModifier","label":"Sandals of the Stag (High Jump or Long Jump)","predicate":[{"or":["action:high-jump","action:long-jump"]}],"selector":"athletics","type":"item","value":3}}],
  "equipment:Im9gFhIGtTxRJkS2": [{"index":0,"actions":["lie","feint"],"source":{"key":"FlatModifier","predicate":[{"or":["action:lie","action:feint"]}],"selector":"deception","type":"item","value":4}}],
  "equipment:AMOs47C4WiVY5IW3": [{"index":0,"source":{"key":"FlatModifier","selector":["diplomacy","deception"],"type":"item","value":2}}],
  "equipment:h7OCAvvnUnCIM9Aj": [{"index":0,"source":{"key":"FlatModifier","selector":["diplomacy","performance"],"type":"item","value":2}}],
  "equipment:dFG2yWRg5yNCfugI": [{"index":0,"source":{"key":"FlatModifier","selector":["acrobatics","stealth"],"type":"item","value":3}}],
  "equipment:hL6z9KnndTO2L12f": [{"index":0,"source":{"key":"FlatModifier","selector":["deception","diplomacy","intimidation","performance"],"type":"item","value":2}}],
  "equipment:VVymhIF6UBThdHP9": [{"index":0,"source":{"key":"FlatModifier","selector":"crafting","slug":"artificer-spectacles-crafting","type":"item","value":3}}],
  "equipment:27huDHK9waL4V3jA": [{"index":0,"actions":["create-a-diversion"],"source":{"key":"FlatModifier","predicate":["action:create-a-diversion"],"selector":["deception"],"type":"item","value":1}},{"index":1,"actions":["palm-an-object"],"source":{"key":"FlatModifier","predicate":["action:palm-an-object"],"selector":["thievery"],"type":"item","value":1}}],
  "equipment:Mi9zCb0x3M40C0kL": [{"index":0,"actions":["make-an-impression"],"source":{"key":"FlatModifier","predicate":["action:make-an-impression"],"selector":["diplomacy"],"type":"item","value":1}},{"index":1,"actions":["coerce"],"source":{"key":"FlatModifier","predicate":["action:coerce"],"selector":["intimidation"],"type":"item","value":1}}],
  "equipment:0PPQl3TEr1yNhhN6": [{"index":0,"actions":["perform:acting","perform:orating","perform:comedy","perform:singing"],"source":{"key":"FlatModifier","label":"Persona Mask (acting, orating, comedy, singing)","predicate":[{"or":["acting","orating","performing-comedy","singing"]}],"selector":"performance","type":"item","value":2}}],
  "equipment:QJ1PhbtbLzwhRlY0": [{"index":0,"actions":["perform:dance"],"source":{"key":"FlatModifier","predicate":["action:perform:dance"],"selector":"performance","type":"item","value":2}}],
  "equipment:MK61BZnXHkazlu5W": [{"index":0,"actions":["swim"],"source":{"key":"FlatModifier","predicate":["action:swim"],"selector":["athletics"],"type":"item","value":2}}],
  "equipment:Pa7wOKJfdSgMCtMg": [{"index":0,"actionsBySelector":{"athletics":["climb"],"thievery":["disable-device","disable-a-device","pick-a-lock"]},"source":{"key":"FlatModifier","predicate":[{"or":["action:climb","action:disable-device","action:disable-a-device","action:pick-a-lock"]}],"selector":["athletics","thievery"],"type":"item","value":2}}],
  "equipment:KJoSUpK6kqLXi4K6": [{"index":0,"actionsBySelector":{"athletics":["climb","swim"],"acrobatics":["balance"]},"source":{"key":"FlatModifier","predicate":[{"or":["action:climb","action:swim","action:balance"]}],"selector":["athletics","acrobatics"],"type":"item","value":2}}],
  "equipment:IwDKK7t6yz0Q8I62": [{"index":1,"actions":["administer-first-aid","treat-wounds"],"source":{"key":"FlatModifier","predicate":[{"or":["action:administer-first-aid","action:treat-wounds"]}],"selector":"medicine","type":"item","value":2}}],
  "equipment:gjigpt5xi68xm2ub": [{"index":0,"actions":["conceal-an-object"],"source":{"key":"FlatModifier","predicate":["action:conceal-an-object"],"selector":"stealth","type":"item","value":2}}],
  "equipment:31knfVD7lEd8BPrQ": [{"index":1,"actions":["high-jump","long-jump"],"source":{"key":"FlatModifier","predicate":[{"or":["action:high-jump","action:long-jump"]}],"selector":"athletics","type":"item","value":3}}],
  "equipment:HHxX5hA2RK7yI483": [{"index":0,"actions":["lie","feint"],"source":{"key":"FlatModifier","predicate":[{"or":["action:lie","action:feint"]}],"selector":"deception","type":"item","value":3}}],
  "equipment:KFWi1lxXJi46VDmz": [{"index":0,"visual":true,"selectors":["perception"],"source":{"key":"FlatModifier","predicate":["visual"],"selector":["perception","saving-throw"],"type":"item","value":2}}],
  "equipment:KQxSa2AihDXJewBG": [{"index":0,"actions":["force-open","reposition","shove"],"source":{"key":"FlatModifier","predicate":[{"or":["action:force-open","action:reposition","action:shove"]}],"selector":["athletics"],"type":"item","value":2}}],
  "equipment:OYeYYJ4i66VtGY3O": [{"index":0,"actions":["sense-direction","track"],"source":{"key":"FlatModifier","label":"Tracker's Goggles (Sense Direction & Track)","predicate":[{"or":["action:sense-direction","action:track"]}],"selector":"survival","type":"item","value":2}}],
  "equipment:Tej30MsQo8Ek9aA6": [{"index":0,"visual":true,"source":{"key":"FlatModifier","predicate":["item:trait:visual"],"selector":"perception","type":"item","value":2}}],
  "equipment:UgfTCOJjjMsrqynr": [{"index":0,"visual":true,"source":{"key":"FlatModifier","predicate":["visual"],"selector":"perception","type":"item","value":1}}],
  "equipment:YxZO0GO7MUR9eWQw": [{"index":0,"visual":true,"source":{"key":"FlatModifier","predicate":["item:trait:visual"],"selector":"perception","type":"item","value":1}}],
  "equipment:aiYkIeEfbuO8bvXx": [{"index":0,"actions":["force-open","reposition","shove"],"source":{"key":"FlatModifier","predicate":[{"or":["action:force-open","action:reposition","action:shove"]}],"selector":["athletics"],"type":"item","value":3}}],
  "equipment:dLTN4FU3qBoDZ5CJ": [{"index":0,"visual":true,"source":{"key":"FlatModifier","predicate":["visual"],"selector":"perception","type":"item","value":2}}],
  "equipment:eAEZWwzLf6Qr1l0Q": [{"index":0,"actions":["lie","feint"],"source":{"key":"FlatModifier","predicate":[{"or":["action:lie","action:feint"]}],"selector":"deception","type":"item","value":2}}],
  "equipment:ecqz1iUGtyQEkZwy": [{"index":1,"actions":["high-jump","long-jump"],"source":{"key":"FlatModifier","predicate":[{"or":["action:high-jump","action:long-jump"]}],"selector":"athletics","type":"item","value":2}}],
  "equipment:fbhRZskdWPrh4ML8": [{"index":0,"visual":true,"source":{"key":"FlatModifier","predicate":["visual"],"selector":"perception","type":"item","value":3}}],
  "equipment:mDIxIVMhbZ7voLhU": [{"index":0,"visual":true,"source":{"key":"FlatModifier","predicate":["visual"],"selector":"perception","type":"item","value":2}}],
  "equipment:oHjCgL1SoVheJwAo": [{"index":0,"actions":["grapple","shove"],"source":{"key":"FlatModifier","predicate":[{"or":["action:grapple","action:shove"]}],"selector":"athletics","type":"item","value":3}}],
  "equipment:rXXNw6dwVn96giDi": [{"index":0,"visual":true,"source":{"key":"FlatModifier","predicate":["item:trait:visual"],"selector":"perception","type":"item","value":3}}],
  "equipment:uT8HoQ3BKI5La8Fu": [{"index":0,"visual":true,"selectors":["perception"],"source":{"key":"FlatModifier","predicate":["visual"],"selector":["perception","saving-throw"],"type":"item","value":3}}],
  "equipment:wJTx2kNgMQJWGvyx": [{"index":0,"actions":["grapple","shove"],"source":{"key":"FlatModifier","predicate":[{"or":["action:grapple","action:shove"]}],"selector":"athletics","type":"item","value":2}}],
  "equipment:85lwgBrZh0cB3PX4": [{"index":1,"visual":true,"source":{"key":"FlatModifier","predicate":["item:trait:visual"],"selector":"perception","type":"item","value":-2}}],
  "equipment:XlmoKh60WMF9ou3J": [{"index":0,"actions":["lie"],"source":{"key":"FlatModifier","predicate":[{"or":["action:lie","action:sense-motive"]}],"selector":"deception","type":"circumstance","value":1}},{"index":1,"actions":["coerce"],"source":{"key":"FlatModifier","predicate":["action:coerce"],"selector":["intimidation"],"type":"circumstance","value":1}}],
  "equipment:4qr2tS58bBYxQvAz": [{"index":0,"actions":["craft"],"source":{"key":"FlatModifier","predicate":["action:craft"],"selector":"crafting","type":"item","value":1}}],
  "equipment:upwbVWWYP6QED8wC": [{"index":0,"actions":["craft"],"source":{"key":"FlatModifier","predicate":["action:craft"],"selector":"crafting","type":"item","value":1}}],
  "equipment:um6HjOHNXNux6WQu": [{"index":0,"actions":["subsist","sense-direction"],"source":{"key":"FlatModifier","predicate":[{"or":["action:subsist","action:sense-direction"]}],"selector":"survival","type":"item","value":1}}],
  "equipment:vcq8mSC6518uTTAi": [{"index":0,"actions":["climb","force-open","high-jump","long-jump"],"source":{"key":"FlatModifier","predicate":[{"or":["action:climb","action:force-open","action:high-jump","action:long-jump"]}],"selector":"athletics","type":"item","value":1}}],
  "equipment:RF12ziGVG9YKGaqU": [{"index":0,"actions":["lie"],"source":{"key":"FlatModifier","label":"Secret-Keeper's Mask","predicate":["action:lie"],"selector":"deception","type":"item","value":1}}],
  "equipment:gScuJzOR6B0D5sHV": [{"index":0,"actions":["lie"],"source":{"key":"FlatModifier","label":"Secret-Keeper's Mask","predicate":["action:lie"],"selector":"deception","type":"item","value":1}}],
  "equipment:lrqWKtJrjb55iHtw": [{"index":0,"actions":["demoralize"],"source":{"key":"FlatModifier","predicate":["action:demoralize"],"selector":["intimidation"],"type":"item","value":1}}],
  "equipment:OX71iN2SXMWMeI5R": [{"index":0,"actions":["lie"],"source":{"key":"FlatModifier","label":"Secret-Keeper's Mask","predicate":["action:lie"],"selector":"deception","type":"item","value":1}}],
  "equipment:iS7hAQMAaThHYE8g": [{"index":0,"actions":["make-an-impression"],"source":{"key":"FlatModifier","label":"Bort's Blessing (Make an Impression)","predicate":["action:make-an-impression"],"selector":"diplomacy","type":"item","value":1}}],
  "equipment:o8l0mvCHAnQUfD6o": [{"index":0,"actions":["make-an-impression"],"source":{"key":"FlatModifier","predicate":["action:make-an-impression"],"selector":"diplomacy","type":"item","value":2}}],
  "equipment:pASszbK2LjpNUJY1": [{"index":0,"actions":["decipher-writing"],"source":{"key":"FlatModifier","predicate":["action:decipher-writing"],"selector":["arcana","occultism","religion","society"],"type":"item","value":1}}],
  "equipment:0T7JuFupBTfDBiHv": [{"index":0,"actionsBySelector":{"acrobatics":["balance"],"athletics":["high-jump","long-jump"]},"source":{"key":"FlatModifier","predicate":[{"or":["action:long-jump","action:high-jump","action:balance"]}],"selector":["acrobatics","athletics"],"type":"item","value":1}}],
  "equipment:K7VHhUamFz3kTnm5": [{"index":0,"visual":true,"source":{"key":"FlatModifier","predicate":["visual"],"selector":"perception","type":"item","value":1}}],
  "equipment:YafmTpwzMsKiAg5b": [{"index":0,"visual":true,"selectors":["perception"],"source":{"key":"FlatModifier","predicate":["visual"],"selector":["perception","saving-throw"],"type":"item","value":1}}],
  "equipment:obtuYCjovpcVaaHQ": [{"index":0,"visual":true,"source":{"key":"FlatModifier","predicate":["item:trait:visual"],"selector":"perception","type":"item","value":1}}],
  "equipment:3R13WDcHOnc5pzfm": [
    {
      "index": 0,
      "actions": [
        "leap"
      ],
      "source": {
        "key": "FlatModifier",
        "predicate": [
          "action:leap"
        ],
        "selector": "athletics",
        "type": "item",
        "value": 1
      }
    },
    {
      "index": 1,
      "actions": [
        "balance",
        "maneuver-in-flight"
      ],
      "source": {
        "key": "FlatModifier",
        "predicate": [
          {
            "or": [
              "action:balance",
              "action:maneuver-in-flight"
            ]
          }
        ],
        "selector": "acrobatics",
        "type": "item",
        "value": 1
      }
    }
  ],
  "equipment:Epc1e1Q9M9bcwOR0": [
    {
      "index": 0,
      "actions": [
        "perform:dance"
      ],
      "source": {
        "key": "FlatModifier",
        "predicate": [
          "action:perform:dance"
        ],
        "selector": "performance",
        "type": "item",
        "value": 1
      }
    }
  ],
  "equipment:MKupH1T018JubYJW": [
    {
      "index": 0,
      "actions": [
        "perform:acting",
        "perform:orating",
        "perform:comedy",
        "perform:singing"
      ],
      "source": {
        "key": "FlatModifier",
        "label": "Persona Mask (acting, orating, comedy, singing)",
        "predicate": [
          {
            "or": [
              "acting",
              "orating",
              "performing-comedy",
              "singing"
            ]
          }
        ],
        "selector": "performance",
        "type": "item",
        "value": 1
      }
    }
  ],
  "equipment:R1NuaPMcEP4rHBhU": [
    {
      "index": 0,
      "actions": [
        "swim"
      ],
      "source": {
        "key": "FlatModifier",
        "predicate": [
          "action:swim"
        ],
        "selector": [
          "athletics"
        ],
        "type": "item",
        "value": 1
      }
    }
  ],
  "equipment:UaOrOGrjcXgSeBvr": [
    {
      "index": 0,
      "actions": [
        "lie",
        "feint"
      ],
      "source": {
        "key": "FlatModifier",
        "predicate": [
          {
            "or": [
              "action:lie",
              "action:feint"
            ]
          }
        ],
        "selector": "deception",
        "type": "item",
        "value": 1
      }
    }
  ],
  "equipment:ZEqAx8jEc6zhX3V1": [
    {
      "index": 0,
      "actions": [
        "sense-direction",
        "track"
      ],
      "source": {
        "key": "FlatModifier",
        "label": "Tracker's Goggles (Sense Direction & Track)",
        "predicate": [
          {
            "or": [
              "action:sense-direction",
              "action:track"
            ]
          }
        ],
        "selector": "survival",
        "type": "item",
        "value": 1
      }
    }
  ],
  "equipment:ksNUlyRHFUSK9xmz": [
    {
      "index": 1,
      "auditory": true,
      "source": {
        "key": "FlatModifier",
        "predicate": [
          "auditory"
        ],
        "selector": "perception",
        "type": "circumstance",
        "value": -2
      }
    }
  ],
  "equipment:CFIAFefybUC27v9I": [
    {
      "index": 0,
      "actions": [
        "climb",
        "grapple",
        "reposition"
      ],
      "source": {
        "key": "FlatModifier",
        "predicate": [
          {
            "or": [
              "action:climb",
              "action:grapple",
              "action:reposition"
            ]
          }
        ],
        "selector": "athletics",
        "type": "item",
        "value": 1
      }
    }
  ],
  "equipment:oC4ZMEdBJ3ia4ALm": [
    {
      "index": 0,
      "actions": [
        "make-an-impression"
      ],
      "source": {
        "key": "FlatModifier",
        "label": "Cloak of Repute (Make an Impression)",
        "predicate": [
          "action:make-an-impression"
        ],
        "selector": "diplomacy",
        "type": "item",
        "value": 1
      }
    }
  ],
  "equipment:fvtbXlaadwtnTLnL": [
    {
      "index": 0,
      "actions": [
        "swim"
      ],
      "source": {
        "key": "FlatModifier",
        "predicate": [
          "action:swim"
        ],
        "selector": [
          "athletics"
        ],
        "type": "item",
        "value": 1
      }
    }
  ],
  "equipment:wRZGJohTF0FFJBrq": [
    {
      "index": 0,
      "actions": [
        "swim"
      ],
      "source": {
        "key": "FlatModifier",
        "predicate": [
          "action:swim"
        ],
        "selector": "athletics",
        "type": "item",
        "value": 1
      }
    }
  ],
  "equipment:iYiA6CMR1N2E2Ny2": [
    {
      "index": 1,
      "auditory": true,
      "source": {
        "key": "FlatModifier",
        "predicate": [
          "auditory"
        ],
        "selector": "perception",
        "type": "item",
        "value": -2
      }
    }
  ]
};
const sameRule=(actual,expected)=>actual&&Object.keys(actual).sort().join('|')===Object.keys(expected).sort().join('|')&&Object.keys(expected).every(key=>JSON.stringify(actual[key])===JSON.stringify(expected[key]));
export function projectWornItems(root){
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'manifest.json'),'utf8'));
 if(manifest.upstream!=='foundryvtt/pf2e'||!/^[0-9a-f]{40}$/.test(manifest.revision))throw Error('Invalid source archive');
 const pack=manifest.packs.find(p=>p.pack==='equipment');
 if(!pack)throw Error('Missing equipment archive');
 const records=[],seenReviewed=new Set(),seenScoped=new Set();
 for(const f of pack.source.files){
   const bytes=fs.readFileSync(path.join(root,f.file));
   if(createHash('sha256').update(bytes).digest('hex')!==f.sha256)throw Error('Archive hash mismatch: '+f.file);
   for(const line of bytes.toString('utf8').trim().split('\n')){
     const x=JSON.parse(line);
     if(x.type!=='equipment'||x.parentId||!x.system?.usage?.value?.startsWith('worn')||!['ORC','OGL'].includes(x.license)||!Array.isArray(x.system.rules))continue;
     const expected=reviewed[x.id];
     if(expected){
       if(!sameRule(x.system.rules[0],expected)||seenReviewed.has(x.id))throw Error('Changed reviewed worn skill source: '+x.id);
       seenReviewed.add(x.id);
     }
     const scoped=scopedReviewed[x.id]??[];
     if(scoped.length){if(seenScoped.has(x.id)||scoped.some(p=>!sameRule(x.system.rules[p.index],p.source)))throw Error('Changed reviewed scoped worn skill source: '+x.id);seenScoped.add(x.id);}
     const covered=(rule,index)=>eligible(rule)||Boolean(expected&&index===0)||scoped.some(p=>p.index===index);
     const modifiers=x.system.rules.flatMap((rule,index)=>{
       if(!covered(rule,index))return [];
       const scope=scoped.find(p=>p.index===index);
       return (scope?.selectors??[rule.selector].flat()).map(selector=>{
         const actions=scope?.actionsBySelector?.[selector]??scope?.actions;
         if(!selectors.has(selector)||scope?.actionsBySelector&&!actions)throw Error('Invalid scoped selector: '+x.id);
         return {index,selector,value:rule.value,...(scope?{type:rule.type,...(actions?{actions}:{}),...(scope.auditory?{auditory:true}:{}),...(scope.visual?{visual:true}:{})}:{})};
       });
     });
     if(modifiers.length)records.push({id:x.id,name:x.name,usage:x.system.usage.value,invested:x.system.traits.value.includes('invested'),publication:x.publication.title,file:x.file,modifiers,unhandled:x.system.rules.filter((rule,index)=>rule.ignored!==true&&(!covered(rule,index)||scoped.some(p=>p.index===index&&p.partial===true))).length});
   }
 }
 if(seenScoped.size!==Object.keys(scopedReviewed).length)throw Error('Missing reviewed scoped worn source');
 if(seenReviewed.size!==Object.keys(reviewed).length)throw Error('Missing reviewed worn skill source');
 records.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
 if(new Set(records.map(x=>x.id)).size!==records.length||!records.length)throw Error('Invalid equipment projection');
 return {schemaVersion:1,revision:manifest.revision,records};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const data=projectWornItems('data/pf2e-source');
 const output='src/data/compendium/runtime-worn-item-rules.json';
 const json=JSON.stringify(data,null,2)+'\n';
 if(process.argv.includes('--check')){if(fs.readFileSync(output,'utf8')!==json)throw Error('Stale runtime worn item catalog');}
 else fs.writeFileSync(output,json);
 console.log(data.records.length+' worn item modifier sources');
}
