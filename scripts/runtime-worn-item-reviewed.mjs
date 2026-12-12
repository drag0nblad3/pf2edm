// Exact reviewed passive clauses whose source representation is an array
// or has a display/identity slug. No new runtime selector or effect lifecycle.
export const reviewed={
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
export const scopedReviewed={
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
  ],
  "equipment:7CCGLWYzsRuodCMM": [{"index":0,"visual":true,"source":{"key":"FlatModifier","predicate":["item:trait:visual"],"selector":"perception","type":"item","value":2}}],
  "equipment:HY6ZJpn5t0FDMTKM": [{"index":0,"actions":["decipher-writing"],"source":{"key":"FlatModifier","predicate":["action:decipher-writing"],"selector":["arcana","occultism","religion","society"],"type":"item","value":2}}],
  "equipment:NFFgDfLBkCjkj0dc": [{"index":0,"actions":["make-an-impression"],"source":{"key":"FlatModifier","label":"Cloak of Repute (Make an Impression)","predicate":["action:make-an-impression"],"selector":"diplomacy","type":"item","value":3}}],
  "equipment:NQGVqxIWaa2fize3": [{"index":0,"actionsBySelector":{"acrobatics":["balance"],"athletics":["high-jump","long-jump"]},"source":{"key":"FlatModifier","predicate":[{"or":["action:long-jump","action:high-jump","action:balance"]}],"selector":["acrobatics","athletics"],"type":"item","value":3}}],
  "equipment:S4w9D1naKennNO5T": [{"index":0,"visual":true,"source":{"key":"FlatModifier","predicate":["item:trait:visual"],"selector":"perception","type":"item","value":1}}],
  "equipment:SOZ7pMEzjVKbwxqe": [{"index":0,"actions":["perform:dance"],"source":{"key":"FlatModifier","predicate":["action:perform:dance"],"selector":"performance","type":"item","value":2}},{"index":1,"actions":["escape"],"source":{"key":"FlatModifier","predicate":["action:escape"],"selector":"acrobatics","type":"item","value":2}}],
  "equipment:dipcMOtBFxtmsjkS": [{"index":0,"actions":["maneuver-in-flight"],"source":{"key":"FlatModifier","predicate":["action:maneuver-in-flight"],"selector":"acrobatics","type":"item","value":2}}],
  "equipment:fuDYKpDN9RmCX7do": [{"index":1,"actions":["lie","impersonate"],"source":{"key":"FlatModifier","predicate":[{"or":["action:lie","action:impersonate"]}],"selector":"deception","type":"item","value":1}}],
  "equipment:fw1lODFkJJk3umz0": [{"index":0,"actions":["lie"],"source":{"key":"FlatModifier","predicate":["action:lie"],"selector":"deception","type":"item","value":3}},{"index":1,"actions":["make-an-impression"],"source":{"key":"FlatModifier","predicate":["action:make-an-impression"],"selector":"diplomacy","type":"item","value":3}}],
  "equipment:ifAp8wHKBZltgHG0": [{"index":0,"actions":["maneuver-in-flight"],"source":{"key":"FlatModifier","predicate":["action:maneuver-in-flight"],"selector":"acrobatics","type":"item","value":3}}],
  "equipment:kcRQT67sLes1cC72": [{"index":0,"actionsBySelector":{"acrobatics":["balance"],"athletics":["high-jump","long-jump"]},"source":{"key":"FlatModifier","predicate":[{"or":["action:long-jump","action:high-jump","action:balance"]}],"selector":["acrobatics","athletics"],"type":"item","value":2}}],
  "equipment:q3Eyp5ncO6lzvGnI": [{"index":0,"actions":["lie"],"source":{"key":"FlatModifier","label":"Secret-Keeper's Mask","predicate":["action:lie"],"selector":"deception","type":"item","value":1}}],
  "equipment:uHUQnRGSKy655bTt": [{"index":0,"visual":true,"source":{"key":"FlatModifier","predicate":["visual"],"selector":"perception","type":"item","value":3}}],
  "equipment:xzN8mFG2Z70SaXLa": [{"index":0,"actions":["make-an-impression"],"source":{"key":"FlatModifier","label":"Cloak of Repute (Make an Impression)","predicate":["action:make-an-impression"],"selector":"diplomacy","type":"item","value":2}}],
  "equipment:NiO3YZ6e9RmajCS7": [{"index":1,"actions":["seek"],"source":{"key":"FlatModifier","predicate":["action:seek"],"selector":"perception","type":"item","value":1}}],
  "equipment:O6deRhRldwTqMP97": [{"index":0,"actions":["seek","sense-motive"],"source":{"key":"FlatModifier","predicate":[{"or":["action:seek","action:sense-motive"]}],"selector":"perception","type":"item","value":1}}],
  "equipment:hAPCk1A2a4kJDzhV": [{"index":0,"actions":["seek"],"target":{"traits":["incorporeal"],"states":["hidden","undetected"],"maxDistanceFt":30},"source":{"key":"FlatModifier","predicate":["action:seek","target:trait:incorporeal",{"or":["target:condition:hidden","target:condition:undetected"]}],"selector":"perception","type":"item","value":2}}],
};
