/**
 * English text. Words in square brackets, such as [attack], become the right key or button name.
 * Levels One, Two and "The sky" still keep their dialogue in their own files; it moves here level by level.
 */
export default {
  loading: {
    enter: 'Press any key or tap to enter',
  },

  menu: {
    levels: 'Levels',
    levelsTitle: 'Choose a level',
    comingSoon: 'Coming soon',
    close: 'Close',
    begin: (level) => `Begin Level ${level}`,
    songCredit: 'Music: “Adwa” by Ejigayehu “Gigi” Shibabaw. © Ejigayehu Shibabaw and the respective rights holders. “Fanno” (ፋኖ ፋኖ) by Kassa Tessema. © Kassa Tessema and the respective rights holders.',
  },

  levels: {
    village: { number: 'One', name: 'The village', date: 'September 1895', summary: 'A herder’s staff, a village at peace, and a drum about to sound.' },
    road: { number: 'Two', name: 'The road north', date: 'Late 1895', summary: 'Belay meets the horse Koster and rides under the flag.' },
    alagi: { number: 'Three', name: 'Amba Alagi', date: '7 December 1895', summary: 'A mountain held by Italy, and an army climbing through the dawn.' },
    adwa: { number: 'Four', name: 'Adwa', date: '1 March 1896', summary: 'The great battle. Belay becomes a leader.' },
    sky: { number: 'Five', name: 'The sky', date: 'Spring 1936', summary: 'Forty years later, a new sound comes over the hills.' },
  },

  rifle: {
    take: 'Take the rifle',
    taken: (rounds) => `Rifle taken, with ${rounds} bullets. Hold [aim], then let go to fire`,
    ammoTaken: (count) => `${count} bullets taken`,
    status: (rounds) => `Rifle ${rounds}`,
    loading: 'Rifle loading',
    empty: 'No bullets left. Walk over a fallen rifle to take more.',
    tooSoon: 'Hold [aim] until the line turns bright, then let go',
    lastRound: 'One bullet left. Belay keeps it.',
    swordsOnly: 'Belay answers a sword with a sword.',
  },

  alagi: {
    opening: { native: 'አምባ አላጌ', title: 'Level Three: Amba Alagi', body: '7 December 1895. Two thousand soldiers of Italy hold the mountain. Before dawn, the army of Ras Makonnen begins to climb.' },
    briefing: {
      lookUp: 'Look up. Three walls of stone, four guns, and above them the summit. Major Toselli holds it for Italy.',
      soHigh: 'It is so high, Balambaras.',
      onlyAHill: 'A mountain is only a hill that people are afraid of. Ras Makonnen goes up the middle. Fitawrari Gebeyehu is already ahead of him.',
      oneBullet: 'Their rifle fires one bullet, then the man must load. Watch the red line. When it burns, be somewhere else.',
      showMe: 'Now show me what your body has learned. Quickly.',
    },
    lesson: {
      objective: 'Practise at the straw man.',
      step: (name, index, total) => `${name} (${index} of ${total})`,
      kick: ['Kick', '[kick] A kick opens any guard. After a parry it knocks the weapon away.'],
      whirl: ['Whirl', '[attack] then [heavy]: a full circle, for when they surround you.'],
      cleave: ['Cleave', '[attack] [attack] then [heavy]: a blow that splits a shield.'],
      slide: ['Slide', 'Hold [run], then [crouch]: go under the bullet and take the legs.'],
      spear: ['Spear', '[throw] Throw a spear at the man with the rifle. Walk over it to take it back.'],
    },
    charge: {
      mount: ['Mount up', 'Koster is waiting by the track.'],
      mountHint: '[interact] beside Koster to ride',
      cry: 'For your mothers! For your fields! Forward!',
      flash: ['FORWARD', 'ወደፊት!'],
      objective: ['The charge', 'Ride through their skirmishers. Keep moving: the red rings are where shells will fall.'],
      cutTip: '[attack] from the saddle cuts to the side where the enemy is',
      trampleTip: 'Hold [run]: a galloping horse knocks men down',
      dismountTip: '[interact] when slow to get down and fight on foot',
    },
    wall: {
      approach: ['The first wall', 'Climb to the lower wall. Stones stop bullets: move from cover to cover.'],
      approachHint: 'Crouch with [crouch] behind the low walls. Rush when they reload',
      objective: ['The first wall', 'Take the wall.'],
      counterTip: 'Parry a bayonet with [block], then [attack] at once to counter',
      disarmTip: 'Parry, then [kick]: take the weapon out of his hands',
    },
    firstRifle: {
      objective: ['A soldier’s rifle', 'Take the rifle lying by the wall.'],
      flash: ['CAPTURED RIFLE', 'የተማረከ ጠመንጃ'],
      heavy: 'It is heavier than my sword.',
      weight: 'It should be. A sword asks you to look at a man. This lets you forget to. Count every bullet, Belay, and know why you spent it.',
    },
    loss: {
      wallIsOurs: 'The first wall is ours! Belay, did you see? They ran like goats! And look at you, with a rifle!',
      cutShort: 'Tonight I eat for two. I promised you, little br',
      getUp: 'Desta? Desta, get up. We won the wall. Get up!',
      heIsGone: 'He is gone, Belay. He was twenty-two.',
      sash: 'Then I will wear his colours. He carried the flag this far. I will carry it to the top.',
      flash: ['BELAY’S ANGER', 'የበላይ ቁጣ'],
    },
    battery: {
      approach: ['The guns', 'Climb to the second wall and silence the guns.'],
      angerHint: 'Anger makes Belay strike harder. Courage fills by itself: [fury]',
      objective: ['The guns', 'Fight through the gun line.'],
      rifleTip: 'Hold [aim] to raise the rifle. Let go when the line turns bright',
      whirlTip: '[attack] then [heavy] to whirl when they close in',
    },
    captain: {
      taunt: 'A child. They send a child against the guns of Italy.',
      answer: 'My friend is lying by your wall. Lift your sword.',
      objective: ['The captain', 'He guards well and answers fast. Kick, parry, counter.'],
      kickTip: '[kick] breaks his guard. Then [attack] to counter',
      cleaveTip: 'He cannot stop [attack] [attack] [heavy]',
    },
    mercy: {
      surrender: 'Basta. It is finished. The Major is falling back. Please.',
      oneBullet: 'One bullet left. One bullet was enough for Desta.',
      gebre: 'Belay. Anger carried you up this mountain. Do not let it live in your house. He has laid down his sword.',
      choice: 'His hands are shaking. He is afraid. So was I, this morning.',
      lower: 'Lower the rifle',
      water: 'Take his sword. Give him water.',
    },
    summit: {
      objective: ['The summit', 'Carry Desta’s flag to the top of Amba Alagi.'],
      flash: ['AMBA ALAGI', 'አምባ አላጌ ነፃ ወጣ'],
      onlyUniforms: 'I was so angry I could not see faces, Balambaras. Only uniforms. Then he looked up.',
      fire: 'I know. It is a fire. It can cook your food or burn your house. Tonight, weep for Desta. That is what the fire is for.',
      bullet: 'I still have the bullet.',
      hardestShot: 'Keep it. Anyone can fire a rifle. Today you did the harder thing.',
      isItOver: 'Is it over now?',
      adwa: 'No. Italy will send a greater army. Emperor Menelik is coming north with all of Ethiopia behind him. There is a town called Adwa.',
    },
    ending: {
      native: 'ድል',
      title: 'The mountain is free',
      body: 'History: Major Toselli was killed that day during the retreat, and most of his force was lost. Twelve weeks later came the battle of Adwa. Desta, Belay and the captain are invented; the thousands they stand for were real.',
      explore: 'Keep exploring',
      toTitle: 'Return to title',
      freeRoam: ['Free roam', 'The mountain is quiet.'],
    },
  },
};
