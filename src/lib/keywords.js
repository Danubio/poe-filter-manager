// Filter vocabulary for Path of Exile 1 and 2.
// Source: GGG's "About Item Filters" page (pathofexile.com/item-filter/about)
// plus what NeverSink's current filters use (PoE 1 v8.21.2, PoE 2 v1.0.1a).
(function (root) {
  const COLORS = ['Red', 'Green', 'Blue', 'Brown', 'White', 'Yellow', 'Cyan', 'Grey', 'Orange', 'Pink', 'Purple'];
  const SHAPES = ['Circle', 'Diamond', 'Hexagon', 'Square', 'Star', 'Triangle', 'Cross', 'Moon', 'Raindrop', 'Kite', 'Pentagon', 'UpsideDownHouse'];
  const RARITIES = ['Normal', 'Magic', 'Rare', 'Unique'];

  // type: num | bool | str (list of names) | rarity | sockets | count-str (count then names) | enum
  const BOTH = {
    Class: 'str', BaseType: 'str', Rarity: 'rarity', ItemLevel: 'num', AreaLevel: 'num', Quality: 'num',
    Sockets: 'sockets', StackSize: 'num', GemLevel: 'num', Width: 'num', Height: 'num',
    BaseArmour: 'num', BaseEvasion: 'num', BaseEnergyShield: 'num', UnidentifiedItemTier: 'num',
    HasExplicitMod: 'count-str', AnyEnchantment: 'bool', Corrupted: 'bool', Mirrored: 'bool', Identified: 'bool',
    TwiceCorrupted: 'bool'
  };
  const POE2_ONLY = { WaystoneTier: 'num', AlwaysShow: 'bool', IsVaalUnique: 'bool', HasVaalUniqueMod: 'bool' };
  const POE1_ONLY = {
    DropLevel: 'num', LinkedSockets: 'num', SocketGroup: 'sockets', MapTier: 'num', HasInfluence: 'str',
    ShaperItem: 'bool', ElderItem: 'bool', ShapedMap: 'bool', ElderMap: 'bool', BlightedMap: 'bool', UberBlightedMap: 'bool',
    MirageMap: 'bool', ZanaMemory: 'bool', MemoryStrands: 'num', FracturedItem: 'bool', SynthesisedItem: 'bool', Replica: 'bool',
    Fated: 'bool', Foulborn: 'bool', Vestigial: 'bool', Scourged: 'bool', HasImplicitMod: 'bool', HasEnchantment: 'count-str',
    HasEaterOfWorldsImplicit: 'num', HasSearingExarchImplicit: 'num', CorruptedMods: 'num',
    EnchantmentPassiveNode: 'str', EnchantmentPassiveNum: 'num', AlternateQuality: 'bool', TransfiguredGem: 'str',
    Exceptional: 'bool', Imbued: 'bool', ArchnemesisMod: 'str', HasCruciblePassiveTree: 'bool', BaseWard: 'num',
    BaseDefencePercentile: 'num'
  };
  const ACTIONS = ['SetTextColor', 'SetBorderColor', 'SetBackgroundColor', 'SetFontSize', 'PlayAlertSound',
    'PlayAlertSoundPositional', 'CustomAlertSound', 'CustomAlertSoundOptional', 'DisableDropSound', 'EnableDropSound',
    'DisableDropSoundIfAlertSound', 'EnableDropSoundIfAlertSound', 'MinimapIcon', 'PlayEffect', 'Continue'];
  const BLOCKS = ['Show', 'Hide', 'Minimal'];

  const CLASSES = {
    2: ['Amulets', 'Augment', 'Belts', 'Body Armours', 'Boots', 'Bows', 'Bucklers', 'Charms', 'Coin', 'Crest Shields', 'Crossbows',
      'Daggers', 'Expedition Logbook', 'Fishing Rods', 'Foci', 'Gloves', 'Helmets', 'Incubators', 'Instance Local Items', 'Jewels',
      'Life Flasks', 'Mana Flasks', 'Map Fragments', 'Omen', 'One Hand Maces', 'One Hand Swords', 'Pinnacle Keys', 'Quarterstaves',
      'Quest Items', 'Quivers', 'Rings', 'Sceptres', 'Skill Gems', 'Socketable', 'Spears', 'Stackable Currency', 'Staves',
      'Support Gems', 'Tablet', 'Talismans', 'Targes', 'Tower Shields', 'Traps', 'Two Hand Maces', 'Two Hand Swords',
      'Uncut Skill Gems', 'Uncut Spirit Gems', 'Uncut Support Gems', 'Vault Keys', 'Wands', 'Waystones', 'Wombgifts'],
    1: ['Abyss Jewels', 'Amulets', 'Belts', 'Blueprints', 'Body Armours', 'Boots', 'Bows', 'Claws', 'Contracts', 'Corpses',
      'Daggers', 'Delve Stackable Socketable Currency', 'Divination Cards', 'Fishing Rods', 'Gloves', 'Heist Brooches',
      'Heist Cloaks', 'Heist Gear', 'Heist Targets', 'Heist Tools', 'Helmets', 'Hybrid Flasks', 'Idols', 'Incursion Items', 'Jewels',
      'Labyrinth Items', 'Labyrinth Trinkets', 'Life Flasks', 'Mana Flasks', 'Map Fragments', 'Maps', 'Misc Map Items',
      'One Hand Axes', 'One Hand Maces', 'One Hand Swords', 'Pantheon Souls', 'Quest Items', 'Quivers', 'Relics', 'Rings',
      'Rune Daggers', 'Sanctum Research', 'Sceptres', 'Shields', 'Skill Gems', 'Stackable Currency', 'Staves', 'Support Gems',
      'Thrusting One Hand Swords', 'Tinctures', 'Trinkets', 'Two Hand Axes', 'Two Hand Maces', 'Two Hand Swords',
      'Utility Flasks', 'Vault Keys', 'Wands', 'Warstaves', 'Wombgifts']
  };


  // Plain names and groups for the "Which items" screen.
  const NAMES = {
    Class: 'Item class', BaseType: 'Base type', Rarity: 'Rarity', Width: 'Width in slots', Height: 'Height in slots', StackSize: 'Stack size',
    ItemLevel: 'Item level', AreaLevel: 'Area level', DropLevel: 'Drop level', GemLevel: 'Gem level', UnidentifiedItemTier: 'Unidentified tier',
    WaystoneTier: 'Waystone tier', MapTier: 'Map tier', BaseArmour: 'Base armour', BaseEvasion: 'Base evasion', BaseEnergyShield: 'Base energy shield',
    BaseWard: 'Base ward', BaseDefencePercentile: 'Defence roll (percentile)', Sockets: 'Sockets', LinkedSockets: 'Linked sockets', SocketGroup: 'Socket colours',
    Quality: 'Quality', Corrupted: 'Corrupted', TwiceCorrupted: 'Corrupted twice', CorruptedMods: 'Corrupted mods', Mirrored: 'Mirrored', Identified: 'Identified',
    AnyEnchantment: 'Has any enchantment', HasExplicitMod: 'Has these mods', HasImplicitMod: 'Has an implicit', HasEnchantment: 'Has this enchantment',
    AlwaysShow: 'Always show', IsVaalUnique: 'Vaal unique', HasVaalUniqueMod: 'Has a Vaal unique mod', HasInfluence: 'Influence',
    ShaperItem: 'Shaper item', ElderItem: 'Elder item', FracturedItem: 'Fractured', SynthesisedItem: 'Synthesised', Replica: 'Replica',
    BlightedMap: 'Blighted map', UberBlightedMap: 'Blight-ravaged map', ShapedMap: 'Shaped map', ElderMap: 'Elder map', ZanaMemory: 'Zana memory',
    MemoryStrands: 'Memory strands', TransfiguredGem: 'Transfigured gem', AlternateQuality: 'Alternate quality', Scourged: 'Scourged'
  };
  const GROUP_OF = {
    'What it is': ['Class', 'BaseType', 'Rarity', 'Width', 'Height', 'StackSize'],
    'Levels and tiers': ['ItemLevel', 'AreaLevel', 'DropLevel', 'GemLevel', 'UnidentifiedItemTier', 'WaystoneTier', 'MapTier'],
    'Defences': ['BaseArmour', 'BaseEvasion', 'BaseEnergyShield', 'BaseWard', 'BaseDefencePercentile'],
    'Sockets': ['Sockets', 'LinkedSockets', 'SocketGroup'],
    'Quality and state': ['Quality', 'Corrupted', 'TwiceCorrupted', 'CorruptedMods', 'Mirrored', 'Identified', 'AlwaysShow'],
    'Mods': ['HasExplicitMod', 'HasImplicitMod', 'AnyEnchantment', 'HasEnchantment', 'IsVaalUnique', 'HasVaalUniqueMod']
  };
  const nameOf = k => NAMES[k] || k.replace(/([a-z])([A-Z])/g, '$1 $2');
  // Groups of the conditions this game understands, in display order; anything unlisted goes to "Special".
  function conditionGroups(game) {
    const all = conditions(game), seen = new Set(), out = [];
    for (const [g, ks] of Object.entries(GROUP_OF)) {
      const list = ks.filter(k => k in all);
      list.forEach(k => seen.add(k));
      if (list.length) out.push({ group: g, keywords: list });
    }
    const rest = Object.keys(all).filter(k => !seen.has(k)).sort();
    if (rest.length) out.push({ group: 'Special', keywords: rest });
    return out;
  }

  function conditions(game) {
    return Object.assign({}, BOTH, game === 2 ? POE2_ONLY : POE1_ONLY);
  }
  function knownAnywhere(k) { return k in BOTH || k in POE1_ONLY || k in POE2_ONLY; }

  Object.assign(root, { NAMES, nameOf, conditionGroups, COLORS, SHAPES, RARITIES, BOTH, POE1_ONLY, POE2_ONLY, ACTIONS, BLOCKS, CLASSES, conditions, knownAnywhere });
})(typeof module !== 'undefined' && module.exports ? module.exports : (window.Keywords = {}));
