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
      'Music: “Adwa” by Ejigayehu “Gigi” Shibabaw. © Ejigayehu Shibabaw and the respective rights holders. “Fanno” (ፋኖ ፋኖ) by Kassa Tessema. © Kassa Tessema and the respective rights holders. “Yaku Banizaw” by Mekuanent Melese. © Mekuanent Melese and the respective rights holders. “Tikur Sew” (ጥቁር ሰው) by Teddy Afro. © Teddy Afro and the respective rights holders.',
  },

  /** The end of Level One: Belay gets a horse and rides out with Gebre. `companions` opens Level Two. */
  rideToWar: {
    lookBehind:
      'I know. The army is passing below the northern ridge, and we are going with it. But you will not go on foot, Belay. Look behind you.',
    flash: ['KOSTER', 'ኮስትር'],
    forMe: 'A horse? For me, Balambaras?',
    hisName:
      'His name is Koster. Speak to him softly and he will carry you to the end of the world. One day men may call you by his name: Abba Koster.',
    greeting: 'Selam, Koster. I am only a goat-herd. Be patient with me.',
    goals: {
      mount: {
        title: 'Abba Koster',
        body: 'Walk to your horse and climb into the saddle.',
        hint: '[interact] beside Koster to ride',
      },
      ride: {
        title: 'Ride to the army',
        body: 'Gallop with Balambaras Gebre through the village and up to the northern ridge.',
        hint: '[move] to ride. Hold [run] to gallop, [jump] to leap',
      },
    },
    companions: {
      weeksOnTheRoad: 'So many weeks on the road, Belay, and Koster has not thrown you once.',
      heKnows: 'I speak to him softly, Balambaras, as you told me.',
    },
  },

  levels: {
    village: {
      number: 'One',
      name: 'The village',
      date: 'September 1895',
      summary: 'A new year, a dance, a drum of war, and a horse of his own.',
    },
    road: { number: 'Two', name: 'The road north', date: 'Late 1895', summary: 'Belay rides Koster under the flag, and meets the enemy.' },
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

  /** The first morning. Each line of the film names its scene in src/game/VillageMorning.js. */
  newYear: {
    card: {
      native: 'እንቁጣጣሽ ፲፰፻፹፰',
      title: 'New Year’s morning',
      body: 'The Ethiopian highlands, September 1895. The rains have ended and the hills are gold with adey abeba.',
    },
    lines: [
      { scene: 'hills', say: 'In these hills the year begins when the rain ends. This is the first morning of the year.' },
      { scene: 'church', say: 'Some go up to the church, dressed in white, and thank God for the rain.' },
      { scene: 'mosque', say: 'Some go up to the mosque on the other hill, and thank God for the same rain.' },
      {
        scene: 'table',
        say: 'Then they sit down to one bread. In this village a wedding can join a church and a mosque, and a child can have uncles in both.',
      },
      { scene: 'fire', say: 'And by the fire the old people tell the children who they are, so that nobody forgets.' },
    ],
    meadow: [
      {
        who: 'mother',
        say: 'Belay! It is the new year, the whole village is dancing, and you are up here with the goats!',
        mood: { smile: 0.8 },
      },
      { who: 'me', say: 'I was training, Emama. Dalcha does not laugh at me.', mood: { smile: 0.6, browUp: 0.4 } },
      { who: 'mother', say: 'Dalcha is a wise old mare. Get on her back, and ride! I am coming with the bread.', mood: { smile: 0.9 } },
      { who: 'me', say: 'Come, Dalcha! Can you hear the drum?', mood: { smile: 1 } },
    ],
    goals: {
      mount: { title: 'Dalcha', body: 'Climb onto the old mare beside you.' },
      ride: {
        title: 'Ride to the feast',
        body: 'Follow the music down to the village.',
        hint: '[move] to ride. Hold [run] to gallop, [jump] to leap',
      },
    },
    circle: [
      { who: 'alemu', say: 'Look who has come down from the hill! Can a goat-herd dance?', mood: { smile: 1 } },
      { who: 'me', say: 'Ask my goats. They have never complained.', mood: { smile: 0.8 } },
      { who: 'alemu', say: 'Then come into the circle, and let your shoulders speak!', mood: { smile: 1 } },
    ],
    hint: { watch: 'Watch Alemu, and listen to the beat', dance: 'Your turn! Press [jump] when the ring closes' },
    farewell: [
      { who: 'alemu', say: 'Your shoulders are braver than your staff! Go now. Your grandfather has a story for you.', mood: { smile: 1 } },
      { who: 'me', say: 'Next year I will dance you into the ground, Alemu.', mood: { smile: 1 } },
    ],
  },

  /** The original words are in src/data/call.js; keep the lines in the same order. */
  call: {
    opening: {
      native: 'መስከረም ፲፰፻፹፰',
      title: 'The call',
      body: 'The new year is only days old. The army of Italy has marched into the north of Ethiopia. The Emperor has the great drum beaten.',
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
        picture: 'gondar',
        lines: [
          {
            who: 'elder',
            say: 'Then came bad years. In Gondar stood the castles of the great kings, but nobody obeyed the kings who sat in them. Every lord ruled his own hill, and brother barred the door against brother.',
          },
          {
            who: 'elder',
            say: 'But in Qwara, at the edge of the land, there was a boy named Kassa. He looked toward Gondar, and he dreamed of one house with one roof.',
          },
          {
            who: 'elder',
            say: 'He had no throne. He had a sword and a stubborn heart. Hill by hill he won that house back, and they crowned him Tewodros, King of Kings.',
          },
        ],
      },
      {
        picture: 'sebastopol',
        lines: [
          {
            who: 'elder',
            say: 'He saw great guns in the hands of strangers, and he said: we shall make our own! They cast one so heavy that hundreds of men had to pull it over the mountains. And when the road was bad, the king got down and moved the stones with his own hands.',
          },
          { who: 'boy', say: 'A king, Ababa? Carrying stones?' },
          {
            who: 'elder',
            say: 'A king, carrying stones. And on the last steep road he stood on a rock above them all, leaning on his spear. He lifted one hand, and thousands fell silent.',
          },
        ],
      },
      {
        picture: 'burningGondar',
        lines: [
          {
            who: 'elder',
            say: 'But hear all of it. Grief made him hard, and his anger fell on his own people too. He burned Gondar, the city of kings, and its churches with it. A song that hides the sorrow is only half a song.',
          },
        ],
      },
      {
        picture: 'maqdala',
        lines: [
          {
            who: 'elder',
            say: 'Then an army came from over the sea, to his mountain, Maqdala. In one afternoon its guns broke his soldiers, and Gebriye, his bravest, fell. Most of his friends had left him.',
          },
          {
            who: 'elder',
            say: 'He let his prisoners from over the sea go home. Now give yourself up, the strangers told him. He would not.',
          },
          { who: 'elder', say: 'To the last few beside him he said: “Leave me. I will die alone.” And they would not go.' },
          {
            who: 'elder',
            say: 'When the gate broke, he laid aside his golden robe, and stood in the cloth of a plain soldier. They had come to lead him away in chains. He took his own pistol, and ended his own life. No one ever led Tewodros away in chains.',
          },
          { who: 'girl', say: 'Was he alone, Ababa?' },
          {
            who: 'elder',
            say: 'At the end, nearly alone. One servant stayed. Weep for him, little one. It is not his dying that we keep. It is how he loved this land.',
          },
          {
            who: 'elder',
            say: 'And a boy who had grown up on that same mountain remembered. His name was Menelik. One heart can love a country, little one. It takes all of us to keep it.',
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

  training: {
    menu: { name: 'Training', summary: 'Learn to move, fight, shoot and ride, at your own pace.' },
    begin: 'Begin training',
    gebreWelcome: 'Nothing in this yard can harm you. Make every mistake here, so that you do not make it out there.',
    choose: {
      first: 'Pick a lesson. Each one takes a few minutes, and you can repeat it as often as you like.',
      next: (name) => `Well done. The next lesson is ${name}.`,
      allDone: 'You have finished every lesson. Practise freely, or begin the story.',
      story: 'Start Level One',
      toTitle: 'Return to title',
    },
    pause: { skip: 'Skip this step', lessons: 'Choose a lesson' },
    step: (name, index, total) => `${name} (${index} of ${total})`,
    lessonDone: ['WELL DONE', 'ጎበዝ!'],
    lessons: {
      moving: {
        name: 'Moving',
        steps: {
          walk: ['Walk', 'Look around and take a few steps.', '[move] to walk. The mouse, or the right thumb, turns the camera'],
          run: ['Run', 'Running lets you close in fast, or get away.', 'Hold [run] while you move'],
          jump: ['Jump', 'Jump over low walls and stones.', '[jump]'],
          crouch: ['Crouch', 'Low walls hide you from rifles when you crouch.', '[crouch] to crouch, then [crouch] again to stand up'],
          roll: ['Roll', 'For a moment, nothing can hit you.', '[dodge], in the direction you are moving'],
          slide: ['Slide', 'Go under a bullet and take the legs.', 'Hold [run], then [crouch] while running'],
        },
      },
      striking: {
        name: 'Striking',
        steps: {
          finisher: [
            'Three strikes',
            'Hit the straw man three times in a row.',
            '[attack] [attack] [attack]: the third blow is a finisher',
          ],
          heavy: ['Heavy blow', 'Slower, but it breaks a guard.', '[heavy] beside the straw man'],
          kick: ['Kick', 'A kick opens a guard.', '[kick]'],
          whirl: ['Whirl', 'A full circle, for when they surround you.', '[attack] then [heavy]'],
          cleave: ['Cleave', 'A blow that splits any guard.', '[attack] [attack] then [heavy]'],
          rush: ['Rushing strike', 'Cross the ground and hit in one move.', 'Hold [run], then [attack] while running'],
          slam: ['Leaping slam', 'Come down on them from above.', '[jump], then [attack] in the air'],
        },
      },
      defending: {
        name: 'Defending',
        steps: {
          guard: ['Guard', 'Alemu will attack. Stop his blow with your weapon.', 'Hold [block] and face him'],
          parry: [
            'Parry',
            'Guard at the last moment, and he loses his balance.',
            'His health bar flashes before he strikes. Press [block] just as the blow lands',
          ],
          counter: ['Counter', 'After a parry he is open for a moment.', 'Parry with [block], then [attack] at once'],
          evade: ['Roll clear', 'Roll while he is striking. Time slows down when you do it well.', '[dodge] during his blow'],
          openGuard: [
            'Open his guard',
            'A fighter who has been hit a few times starts to guard. Kick him.',
            '[attack] [attack] then [kick]',
          ],
          disarm: ['Disarm', 'Kick right after a parry, and his weapon flies away.', 'Parry with [block], then [kick] at once'],
          fury: ['Lion’s Fury', 'Fighting well fills the gold bar. It is full now.', '[fury] to let it out'],
        },
      },
      weapons: {
        name: 'Spear and rifle',
        steps: {
          throwSpear: ['Throw a spear', 'Spears reach people your sword cannot.', 'Look at the straw man, then [throw]'],
          spearBack: ['Take it back', 'A thrown spear is not lost.', 'Walk over the spear'],
          takeRifle: [
            'Take a rifle',
            'In battle, soldiers drop their rifles when they fall.',
            'Walk to the rifle on the ground, then [interact]',
          ],
          focus: [
            'Aim and focus',
            'Turn toward the straw man. The ring closes as your hands grow steady.',
            'Hold [aim] until the ring turns gold',
          ],
          fire: [
            'Fire',
            'The rifle is strong, but every shot is followed by a slow reload.',
            'Hold [aim], wait for gold, then let go. [dodge] cancels',
          ],
          moreRounds: ['Find more bullets', 'Other fallen rifles still have bullets in them.', 'Walk over the second rifle'],
          dodgeShot: [
            'Dodge a bullet',
            'Zewde will shoot at you. Watch the red line.',
            'When the line turns bright, move aside or [dodge]',
          ],
        },
      },
      riding: {
        name: 'Riding',
        steps: {
          mount: ['Mount', 'Koster is waiting beside the yard.', '[interact] beside Koster'],
          gallop: ['Gallop', 'A galloping horse knocks men down.', '[move] to ride. Hold [run] to gallop'],
          leap: ['Leap', 'Koster can jump over walls.', '[jump] while riding'],
          saddleCut: ['Strike from the saddle', 'Ride past Alemu and strike.', '[attack] when he is beside you'],
          dismount: ['Get down', 'You fight better on foot in tight places.', 'Slow down, then [interact]'],
          stay: ['Tell him to stay', 'Koster follows you unless you tell him to wait.', '[call] beside Koster'],
          come: ['Call him', 'He comes from far away when you whistle.', 'Walk a few steps away, then [call]'],
        },
      },
      free: {
        name: 'Free practice',
        objective: ['Free practice', 'Everything is yours to try. Speak to Alemu to fight him and Tariku together.'],
        spar: 'Spar with Alemu and Tariku',
        bout: ['A friendly bout', 'Use anything you have learned.'],
      },
    },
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
