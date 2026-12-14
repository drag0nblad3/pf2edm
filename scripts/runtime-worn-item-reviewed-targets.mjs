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
// Target traits are supplied by the real rolled action; never inferred from an action name.
export const targetReviewed={
  // Explicit prose supplies the type omitted by this pinned rule. Do not broaden the target predicate.
  "equipment:OXZHwDQVxDXxEYTv": [{"index":0,"actions":["hide","sneak"],"targetTraitsAny":["unholy"],"type":"item","descriptionEvidence":"a +1 item bonus to Stealth checks to Hide and Sneak from creatures with the unholy trait","partial":true,"source":{"key":"FlatModifier","predicate":[{"or":["action:sneak","action:hide"]},"target:trait:unholy"],"selector":["stealth"],"value":1}}],
  "equipment:Oudcra1CGDmUq0BH": [{"index":0,"actions":["impersonate"],"partial":true,"source":{"key":"FlatModifier","label":"Unmemorable Mantle (Impersonate & Lie in character)","predicate":[{"or":["action:impersonate","action:lie"]}],"selector":"deception","type":"item","value":1}}],
  "equipment:FeTIulA91s33rExI": [{"index":0,"targetTraitsAny":["undead"],"source":{"key":"FlatModifier","predicate":["target:mode:undead"],"selector":["deception","intimidation"],"type":"item","value":1}}],
  "equipment:YCjVrQnHfOtpmjYW": [{"index":0,"actions":["make-an-impression","request"],"targetTraitsAny":["dwarf"],"source":{"key":"FlatModifier","label":"Belt of 5 Kings (dwarves)","predicate":["target:trait:dwarf"],"selector":"diplomacy","type":"circumstance","value":1}},{"index":1,"targetTraitsAny":["giant","orc"],"source":{"key":"FlatModifier","label":"Belt of 5 Kings (giants, orcs)","predicate":[{"or":["target:trait:giant","target:trait:orc"]}],"selector":"intimidation","type":"circumstance","value":1}}],
  "equipment:dRVDcmkaB2p8zPcs": [{"index":0,"targetTraitsAny":["human"],"source":{"key":"FlatModifier","predicate":["target:trait:human"],"selector":"intimidation","type":"item","value":2}},{"index":1,"actions":["request","make-an-impression"],"targetTraitsAny":["human"],"source":{"key":"FlatModifier","predicate":["target:trait:human",{"or":["action:request","action:make-an-impression"]}],"selector":"diplomacy","type":"item","value":2}}],
};
