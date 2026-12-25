import adwa from './adwa.en.js';

/**
 * English text. The Amharic of the conversations is in amharic.js, with the English line as its key. Words in square brackets, such as [attack], become the right key or button name.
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
    songCredit:
      'Music: “Adwa” by Ejigayehu “Gigi” Shibabaw. © Ejigayehu Shibabaw and the respective rights holders. “Fanno” (ፋኖ ፋኖ) by Kassa Tessema. © Kassa Tessema and the respective rights holders.',
  },

  levels: {
    village: {
      number: 'One',
      name: 'The village',
      date: 'September 1895',
      summary: 'A herder’s staff, a village at peace, and a drum about to sound.',
    },
    road: { number: 'Two', name: 'The road north', date: 'Late 1895', summary: 'Belay meets the horse Koster and rides under the flag.' },
    alagi: {
      number: 'Three',
      name: 'Amba Alagi',
      date: '7 December 1895',
      summary: 'A mountain held by Italy, and an army climbing through the dawn.',
    },
    adwa: {
      number: 'Four',
      name: 'Adwa',
      date: '1 March 1896',
      summary: 'A night of lanterns, a day of battle, and a herder whom others follow.',
    },
    sky: { number: 'Five', name: 'The sky', date: 'Spring 1936', summary: 'Forty years later, a new sound comes over the hills.' },
  },

  /** The original words are in src/data/call.js; keep the lines in the same order. */
  call: {
    opening: {
      native: 'መስከረም ፲፰፻፹፰',
      title: 'The call',
      body: 'September 1895. The army of Italy has marched into the north of Ethiopia. The Emperor has the great drum beaten.',
    },
    menelik: { name: 'Emperor Menelik II', title: 'ዳግማዊ ምኒልክ' },
    lines: [
      'An enemy has come.',
      'I saw our cattle dying and our people worn out, so until now I kept silent. But he comes on and on, digging into the earth like a mole.',
      'Now, with God’s help, I will not hand over my country.',
      'My people, I do not believe I have wronged you before now. And you have never disappointed me.',
      'You who are strong, help me with your strength. You who are not, help me with your prayers, for your children, your wife and your faith.',
    ],
    travels: {
      native: 'የክተት አዋጅ',
      title: 'From drum to drum',
      body: 'The call goes from market to market and from hill to hill. It has not yet reached one small village in the north.',
    },
    messenger: {
      arrives:
        'The drums are beating the Emperor’s call in every market! An enemy has come, he says, and digs into our earth like a mole. He will not hand over his country.',
      asks: 'And he says: “You who are strong, help me with your strength. You who are not, help me with your prayers.”',
    },
  },

  /**
   * The old man's story. It is told the Ethiopian way: he calls "teret teret", the children answer, and lines return like a song.
   * The Amharic is in amharic.js; `picture` is one of the pictures in src/world/TaleStage.js.
   */
  tale: {
    skip: 'Skip the story',
    opening: [
      { who: 'boy', say: 'A story, Ababa! A big one! One with lions in it!', mood: { smile: 1, browUp: 0.6 } },
      { who: 'elder', say: 'Teret, teret! A story, a story!', mood: { smile: 0.8, browUp: 0.5 } },
      { who: 'girl', say: 'Yelam beret! We are listening, Ababa!', mood: { smile: 1 } },
      { who: 'me', say: 'Selam, Ababa. Is there room for one more at the fire?', mood: { smile: 0.7 } },
      { who: 'elder', say: 'For you, Belay, always. Sit. This is the oldest story I own, and you are in it.', mood: { smile: 0.6 } },
      {
        who: 'elder',
        say: 'Wake, old fire, and lend me your tongue! Let me tell of the high country, nearest to the sun: of the hands that made it, and the hearts that would not let it go.',
        mood: { browUp: 0.6 },
      },
    ],
    pictures: [
      {
        picture: 'aksum',
        lines: [
          {
            who: 'elder',
            say: 'First came Aksum, Aksum of the tall stones! Her ships crossed the Red Sea, and her kings pressed their own faces into gold.',
          },
          {
            who: 'elder',
            say: 'And they said: let us raise one stone higher than fourteen men. They pulled as one ox pulls. They breathed as one chest breathes. Ho! And ho! And the mountain stood up.',
          },
          { who: 'girl', say: 'Who made it, Ababa?' },
          { who: 'elder', say: 'Your people made it.' },
        ],
      },
      {
        picture: 'lalibela',
        lines: [
          {
            who: 'elder',
            say: 'Then came Lalibela, the king who built downward. Other kings pile stone upon stone. He looked into the living rock, and saw a church asleep inside it.',
          },
          {
            who: 'elder',
            say: 'All day the chisels rang like rain. And at night, the old ones say, angels picked up the tools, so that every morning found more done than the evening had left.',
          },
          { who: 'boy', say: 'Who made it, Ababa?' },
          { who: 'elder', say: 'Your people made it. And the angels, a little.' },
        ],
      },
      {
        picture: 'letters',
        lines: [
          {
            who: 'elder',
            say: 'But a stone can only stand. A word can walk! So our people made letters of their own, and gave to each one seven faces.',
          },
          { who: 'girl', say: 'Ha! Hu! Hi! I know them, Ababa! I know them all!' },
          { who: 'elder', say: 'Then you are rich. An enemy can burn a house, little one. He cannot burn what you know by heart.' },
        ],
      },
      {
        picture: 'table',
        lines: [
          {
            who: 'elder',
            say: 'And the house had many rooms. Farmers and herders, people of the cross and people of the crescent, each with their own songs and their own tongue, and one basket of bread between them.',
          },
          {
            who: 'elder',
            say: 'Once strangers came over the sea, hunted for their faith. Gold was sent to the king of Aksum, to buy them back. He returned the gold. He kept the strangers.',
          },
          { who: 'boy', say: 'He gave back the gold?' },
          { who: 'elder', say: 'All of it. A land is only as great as the people it makes room for.' },
        ],
      },
      {
        picture: 'tewodros',
        lines: [
          {
            who: 'elder',
            say: 'Then came bad years. Every lord was king of his own hill, and brother barred the door against brother. But in Qwara, at the edge of the land, a boy named Kassa dreamed of one house with one roof.',
          },
          {
            who: 'elder',
            say: 'He had no throne. He had a sword and a stubborn heart. Hill by hill he won that house back, and they crowned him Tewodros, King of Kings.',
          },
          {
            who: 'elder',
            say: 'He saw great guns in the hands of strangers, and he said: we shall make our own! They cast one so heavy that hundreds of men had to pull it over the mountains. And when the road was bad, the king got down and moved the stones with his own hands.',
          },
          { who: 'boy', say: 'A king, Ababa? Carrying stones?' },
          {
            who: 'elder',
            say: 'A king, carrying stones. But hear all of it. Grief made him hard, and his anger fell on his own people too. A song that hides the sorrow is only half a song.',
          },
          {
            who: 'elder',
            say: 'Then an army came from over the sea, to his mountain, Magdala. Most of his friends had left him. He let his prisoners go home. Give yourself up, they told him. He would not. No one ever led Tewodros away in chains.',
          },
          { who: 'girl', say: 'Was he alone, Ababa?' },
          {
            who: 'elder',
            say: 'At the end, nearly alone. And a boy who had grown up on that same mountain remembered it. His name was Menelik. One heart can love a country, little one. It takes all of us to keep it.',
          },
        ],
      },
      {
        picture: 'defenders',
        lines: [
          {
            who: 'elder',
            say: 'But a lamp on a hill is seen from far away. They came from the north with new rifles, to Gundet, and to Gura. They came from over the sea with cannon, to Dogali. And each time, the drum spoke.',
          },
          {
            who: 'elder',
            say: 'Then up rose Yohannes the king, who bent only to pray. Up rose Alula of the swift spears, who fell on Dogali as the storm falls on dry grass. They were afraid, and they stood. That is all that brave means.',
          },
          { who: 'girl', say: 'And who kept it, Ababa?' },
          { who: 'elder', say: 'Nobody gave it to us, and nobody kept it for us. Your people kept it.' },
        ],
      },
    ],
    closing: [
      { who: 'me', say: 'But I only herd goats, Ababa. What can I keep?', mood: { browUp: 0.8, frown: 0.3 } },
      {
        who: 'elder',
        say: 'Everything, Belay. A country is kept in three ways. Learn it, so you know what it is worth. Share it, so that no one stands alone. And if someone comes to take it, stand in front of it.',
        mood: { browUp: 0.4 },
      },
      { who: 'elder', say: 'Most days, the first two are enough. Now, children! Who made it?', mood: { smile: 0.6 } },
      { who: 'boy', say: 'Our people made it!', mood: { smile: 1 } },
      { who: 'elder', say: 'Who kept it?', mood: { smile: 0.7 } },
      { who: 'girl', say: 'Our people kept it!', mood: { smile: 1 } },
      { who: 'elder', say: 'And who will keep it now? ... Belay? What do you hear?', mood: { browUp: 0.6, smile: 0.3 } },
      { who: 'me', say: 'Birds. The fire. Children laughing, and the flag snapping in the wind.', mood: { browUp: 0.5 } },
      {
        who: 'elder',
        say: 'That is what a country sounds like when it is free. Learn the sound well, so you will know if it ever stops.',
        mood: { browDown: 0.3 },
      },
      {
        who: 'elder',
        say: 'My story is told. Give it back to me one day, and wipe my mouth with bread!',
        mood: { smile: 0.9 },
      },
      { who: 'me', say: 'Ababa, is it true that Balambaras Gebre was at Dogali?', mood: { browUp: 0.7 } },
      {
        who: 'elder',
        say: 'He was, and he carries it still. Go and hear it from him. He is in the training yard, and he says you hold that staff like a broom.',
        mood: { smile: 0.9 },
      },
    ],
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

  adwa,
  alagi: {
    opening: {
      native: 'አምባ አላጌ',
      title: 'Level Three: Amba Alagi',
      body: '7 December 1895. Two thousand soldiers of Italy hold the mountain. Before dawn, the army of Ras Makonnen begins to climb.',
    },
    briefing: {
      lookUp: 'Look up. Three walls of stone, four guns, and above them the summit. Major Toselli holds it for Italy.',
      soHigh: 'It is so high, Balambaras.',
      onlyAHill:
        'A mountain is only a hill that people are afraid of. Ras Makonnen goes up the middle. Fitawrari Gebeyehu is already ahead of him.',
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
      weight:
        'It should be. A sword asks you to look at a man. This lets you forget to. Count every bullet, Belay, and know why you spent it.',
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
