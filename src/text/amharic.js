/**
 * The Amharic of every conversation, shown above the English. The English line is the key.
 * After changing or adding a line, run `node tools/check-amharic.mjs`: it lists what is missing here.
 * Menelik's call is not here: his own words are in src/data/call.js.
 */
export const NAMES = {
  Belay: 'በላይ',
  'The story': 'ታሪኩ',
  'Emperor Menelik II': 'ዳግማዊ ምኒልክ',
  'Ababa Tessema': 'አባባ ተሰማ',
  'Ababa Belay': 'አባባ በላይ',
  Hirut: 'ሂሩት',
  Gebre: 'ገብሬ',
  'Balambaras Gebre': 'ባላምባራስ ገብሬ',
  Alemu: 'ዓለሙ',
  Tariku: 'ታሪኩ',
  Kebede: 'ከበደ',
  Tsehay: 'ፀሐይ',
  Almaz: 'አልማዝ',
  Aster: 'አስቴር',
  Zewde: 'ዘውዴ',
  Worku: 'ወርቁ',
  Desta: 'ደስታ',
  Dejene: 'ደጀኔ',
  Abebe: 'አበበ',
  Selam: 'ሰላም',
  Yonas: 'ዮናስ',
  Bekele: 'በቀለ',
  Tadesse: 'ታደሰ',
  Haile: 'ኃይሌ',
  Mulu: 'ሙሉ',
  Girma: 'ግርማ',
  Askari: 'አስካሪ',
  'Patrol leader': 'የቃፊሮች አለቃ',
  'Empress Taytu': 'እቴጌ ጣይቱ',
  'Italian soldier': 'የጣሊያን ወታደር',
  'Italian officer': 'የጣሊያን መኮንን',
  'Italian captain': 'የጣሊያን ሻምበል',
};

export const LINES = {
  /* ------------------------------------------------ Level One: the opening */
  'In a village of stone and thatch, the days are counted in harvests and feast days. No stranger has ever ruled here.':
    'በድንጋይና በሣር በተሠራች አንዲት መንደር፣ ቀን የሚቆጠረው በመኸርና በበዓላት ነው። እዚህ ባዕድ ገዝቶ አያውቅም።',
  'The children run where they please, and nobody tells them to stop. This is what freedom feels like.':
    'ልጆች እንዳሻቸው ይሮጣሉ፤ ቁሙ የሚላቸው የለም። ነፃነት ማለት እንዲህ ነው።',
  'Above them flies the flag of green, yellow and red, and on it walks the Lion of Judah.':
    'ከበላያቸው አረንጓዴ፣ ቢጫ፣ ቀይ ሰንደቅ ዓላማ ይውለበለባል፤ በላዩም የይሁዳ አንበሳ ይራመዳል።',
  'And every day the old man tells them how their ancestors kept this land free.':
    'ሽማግሌውም በየቀኑ አባቶቻቸው ይህችን ምድር እንዴት በነፃነት እንዳቆዩአት ይነግሯቸዋል።',
  'But beyond the northern mountains, the army of Italy is marching inland from the Red Sea.':
    'ነገር ግን ከሰሜን ተራሮች ማዶ፣ የጣሊያን ጦር ከቀይ ባሕር ተነሥቶ ወደ መሐል አገር እየገሰገሰ ነው።',
  "This is Belay. He herds goats, and he dreams of the warriors in his grandfather's stories.":
    'ይህ በላይ ነው። ፍየል ይጠብቃል፤ በአያቱ ተረት ውስጥ ያሉትን ጀግኖችም ያልማል።',
  'Belay! The goats came home an hour before you did. They have better manners.': 'በላይ! ፍየሎቹ ካንተ አንድ ሰዓት ቀድመው ገቡ። ከአንተ ይልቅ እነሱ ጨዋ ናቸው።',
  'I was training, Emama. One day I will carry a spear like Balambaras Gebre.': 'እየተለማመድኩ ነበር እማማ። አንድ ቀን እንደ ባላምባራስ ገብሬ ጦር እይዛለሁ።',
  'One day. Today you carry good wishes to your grandfather. He is by the fire. Go and greet him properly.':
    'አንድ ቀን። ዛሬ ግን ለአያትህ ሰላምታ ይዘህ ሂድ። እሳቱ ዳር ናቸው። ሄደህ በወጉ ሰላም በላቸው።',
  'Yes, Emama. I am going!': 'እሺ እማማ። ሄድኩ!',

  /* ------------------------------------------------ Level One: the fireside story */
  'A story, Ababa! A big one! One with lions in it!': 'ተረት አባባ! ትልቅ ተረት! አንበሳ ያለበት!',
  'Teret, teret! A story, a story!': 'ተረት ተረት!',
  'Yelam beret! We are listening, Ababa!': 'የላም በረት! እየሰማን ነው አባባ!',
  'Selam, Ababa. Is there room for one more at the fire?': 'ሰላም አባባ። እሳቱ ዳር ለአንድ ሰው ቦታ አለ?',
  'For you, Belay, always. Sit. This is the oldest story I own, and you are in it.':
    'ለአንተ በላይ፣ ሁልጊዜም አለ። ተቀመጥ። ይህ ካሉኝ ታሪኮች ሁሉ የቆየው ነው፤ አንተም በውስጡ አለህ።',
  'Wake, old fire, and lend me your tongue! Let me tell of the high country, nearest to the sun: of the hands that made it, and the hearts that would not let it go.':
    'ንቃ አንተ አሮጌ እሳት፣ ምላስህን አውሰኝ! ለፀሐይ ስለምትቀርበው ደገኛ አገር ልናገር፤ ስለሠሯት እጆች፣ አንለቃትም ስላሉ ልቦች።',
  'First came Aksum, Aksum of the tall stones! Her ships crossed the Red Sea, and her kings pressed their own faces into gold.':
    'መጀመሪያ አክሱም ነበረች፣ የረጃጅም ሐውልቶቿ አክሱም! መርከቦቿ ቀይ ባሕርን ተሻገሩ፤ ነገሥታቷም መልካቸውን በወርቅ ላይ ቀረጹ።',
  'And they said: let us raise one stone higher than fourteen men. They pulled as one ox pulls. They breathed as one chest breathes. Ho! And ho! And the mountain stood up.':
    'እንዲህም አሉ፦ ከዐሥራ አራት ሰው ቁመት የሚበልጥ አንድ ድንጋይ እናቁም። እንደ አንድ በሬ ጎተቱ። እንደ አንድ ደረት ተነፈሱ። ሆ! ሆ! ተራራውም ቆመ።',
  'Who made it, Ababa?': 'ማን ሠራው አባባ?',
  'Your people made it.': 'ወገኖችሽ ሠሩት።',
  'Then came Lalibela, the king who built downward. Other kings pile stone upon stone. He looked into the living rock, and saw a church asleep inside it.':
    'ከዚያ ላሊበላ መጣ፣ ወደ ታች የገነባው ንጉሥ። ሌሎች ነገሥታት ድንጋይ በድንጋይ ላይ ይከምራሉ። እሱ ግን ወደ ሕያው ዐለት ተመለከተ፤ በውስጡም የተኛች ቤተ ክርስቲያን አየ።',
  'All day the chisels rang like rain. And at night, the old ones say, angels picked up the tools, so that every morning found more done than the evening had left.':
    'ቀኑን ሙሉ መሮዎች እንደ ዝናብ ሲያስተጋቡ ዋሉ። ሌሊት ደግሞ፣ አባቶች እንደሚሉት፣ መላእክት መሣሪያዎቹን ያነሡ ነበር፤ ስለዚህ ማታ ከተተወው ይልቅ ጠዋት ብዙ ተሠርቶ ይገኝ ነበር።',
  'Your people made it. And the angels, a little.': 'ወገኖችህ ሠሩት። መላእክትም ጥቂት አገዙ።',
  'But a stone can only stand. A word can walk! So our people made letters of their own, and gave to each one seven faces.':
    'ድንጋይ ግን መቆም ብቻ ነው የሚችለው። ቃል ግን ይራመዳል! ስለዚህ ሕዝባችን የራሱን ፊደል ሠራ፤ ለእያንዳንዱም ሰባት መልክ ሰጠው። ሀ ሁ ሂ ሃ ሄ ህ ሆ።',
  'Ha! Hu! Hi! I know them, Ababa! I know them all!': 'ሀ! ሁ! ሂ! አውቃቸዋለሁ አባባ! ሁሉንም አውቃቸዋለሁ!',
  'Then you are rich. An enemy can burn a house, little one. He cannot burn what you know by heart.':
    'እንግዲያው ሀብታም ነሽ። ጠላት ቤት ሊያቃጥል ይችላል የኔ ልጅ። በልብሽ የያዝሽውን ግን ሊያቃጥለው አይችልም።',
  'And the house had many rooms. Farmers and herders, people of the cross and people of the crescent, each with their own songs and their own tongue, and one basket of bread between them.':
    'ቤቱም ብዙ ክፍሎች ነበሩት። ገበሬና አርብቶ አደር፣ ክርስቲያንና ሙስሊም፣ እያንዳንዱ የራሱ ዘፈንና የራሱ ቋንቋ አለው፤ የሚበሉት ግን ከአንድ መሶብ ነው።',
  'Once strangers came over the sea, hunted for their faith. Gold was sent to the king of Aksum, to buy them back. He returned the gold. He kept the strangers.':
    'በአንድ ወቅት በእምነታቸው የተሳደዱ እንግዶች ባሕር ተሻግረው መጡ። እነሱን ለመመለስ ለአክሱም ንጉሥ ወርቅ ተላከለት። ወርቁን መለሰ። እንግዶቹን አስቀረ።',
  'He gave back the gold?': 'ወርቁን መለሰው?',
  'All of it. A land is only as great as the people it makes room for.': 'ሁሉንም። የአገር ታላቅነት የሚለካው ለሰው በምትሰጠው ቦታ ነው።',
  'Then came bad years. Every lord was king of his own hill, and brother barred the door against brother. But in Qwara, at the edge of the land, a boy named Kassa dreamed of one house with one roof.':
    'ከዚያ ክፉ ዘመን መጣ። መስፍን ሁሉ በየኮረብታው ነገሠ፤ ወንድምም በወንድሙ ላይ በሩን ዘጋ። በቋራ ግን፣ በአገር ዳርቻ፣ ካሣ የሚባል ልጅ አንድ ጣሪያ ያላትን አንድ ቤት አለመ።',
  'He had no throne. He had a sword and a stubborn heart. Hill by hill he won that house back, and they crowned him Tewodros, King of Kings.':
    'ዙፋን አልነበረውም። ሰይፍና እምቢተኛ ልብ ነበረው። ኮረብታ በኮረብታ ያችን ቤት መለሳት፤ ቴዎድሮስ፣ ንጉሠ ነገሥት ብለውም ዘውድ ጫኑለት።',
  'He saw great guns in the hands of strangers, and he said: we shall make our own! They cast one so heavy that hundreds of men had to pull it over the mountains. And when the road was bad, the king got down and moved the stones with his own hands.':
    'በባዕዳን እጅ ታላላቅ መድፎችን አየ፤ የራሳችንን እንሠራለን! አለ። በመቶ የሚቆጠሩ ሰዎች በተራራ ላይ የሚጎትቱት እጅግ ከባድ መድፍ ተሠራ። መንገዱ ሲከፋም ንጉሡ ወርዶ ድንጋዩን በገዛ እጁ አነሣ።',
  'A king, Ababa? Carrying stones?': 'ንጉሥ አባባ? ድንጋይ ተሸክሞ?',
  'A king, carrying stones. But hear all of it. Grief made him hard, and his anger fell on his own people too. A song that hides the sorrow is only half a song.':
    'ንጉሥ፣ ድንጋይ ተሸክሞ። ግን ሁሉንም ስሙ። ሐዘን ጨካኝ አደረገው፤ ቁጣውም በገዛ ሕዝቡ ላይ ወረደ። ሐዘኑን የሚደብቅ ዘፈን ግማሽ ዘፈን ነው።',
  'Then an army came from over the sea, to his mountain, Magdala. Most of his friends had left him. He let his prisoners go home. Give yourself up, they told him. He would not. No one ever led Tewodros away in chains.':
    'ከዚያ ባሕር ተሻግሮ የመጣ ጦር ወደ ተራራው ወደ መቅደላ ደረሰ። አብዛኞቹ ወዳጆቹ ትተውት ነበር። እስረኞቹን ወደ አገራቸው ሰደደ። እጅህን ስጥ አሉት። እምቢ አለ። ቴዎድሮስን በሰንሰለት አስሮ የወሰደው ማንም የለም።',
  'Was he alone, Ababa?': 'ብቻውን ነበር አባባ?',
  'At the end, nearly alone. And a boy who had grown up on that same mountain remembered it. His name was Menelik. One heart can love a country, little one. It takes all of us to keep it.':
    'በመጨረሻው ብቻውን ነበር ማለት ይቻላል። በዚያው ተራራ ያደገ አንድ ልጅ ግን ይህን አልረሳም። ስሙ ምኒልክ ነበር። አገርን መውደድ አንድ ልብ ይበቃዋል የኔ ልጅ። ለመጠበቅ ግን ሁላችንም ያስፈልጋል።',
  'But a lamp on a hill is seen from far away. They came from the north with new rifles, to Gundet, and to Gura. They came from over the sea with cannon, to Dogali. And each time, the drum spoke.':
    'በኮረብታ ላይ ያለ መብራት ግን ከሩቅ ይታያል። አዲስ ጠመንጃ ይዘው ከሰሜን ወደ ጉንደትና ወደ ጉራ መጡ። መድፍ ይዘው ባሕር ተሻግረው ወደ ዶጋሊ መጡ። በእያንዳንዱም ጊዜ ነጋሪት ተናገረ።',
  'Then up rose Yohannes the king, who bent only to pray. Up rose Alula of the swift spears, who fell on Dogali as the storm falls on dry grass. They were afraid, and they stood. That is all that brave means.':
    'ያኔ ለጸሎት ብቻ የሚንበረከከው ንጉሥ ዮሐንስ ተነሣ። ባለ ፈጣን ጦሩ አሉላ ተነሣ፤ ማዕበል በደረቅ ሣር ላይ እንደሚወርድ በዶጋሊ ላይ ወረደ። ፈርተው ነበር፤ ግን ቆሙ። ጀግንነት ማለት ይኸው ነው።',
  'And who kept it, Ababa?': 'ማን ጠበቃት አባባ?',
  'Nobody gave it to us, and nobody kept it for us. Your people kept it.': 'ማንም አልሰጠንም፤ ማንም አልጠበቀልንም። ወገኖችሽ ጠበቋት።',
  'But I only herd goats, Ababa. What can I keep?': 'እኔ ግን ፍየል ጠባቂ ብቻ ነኝ አባባ። ምን መጠበቅ እችላለሁ?',
  'Everything, Belay. A country is kept in three ways. Learn it, so you know what it is worth. Share it, so that no one stands alone. And if someone comes to take it, stand in front of it.':
    'ሁሉንም በላይ። አገር በሦስት መንገድ ትጠበቃለች። ተማራት፣ ዋጋዋን እንድታውቅ። አካፍላት፣ ማንም ብቻውን እንዳይቆም። ሊወስዳት የሚመጣ ካለም በፊቷ ቁም።',
  'Most days, the first two are enough. Now, children! Who made it?': 'አብዛኛውን ጊዜ የመጀመሪያዎቹ ሁለቱ ይበቃሉ። አሁን ልጆች! ማን ሠራት?',
  'Our people made it!': 'ወገኖቻችን ሠሯት!',
  'Who kept it?': 'ማን ጠበቃት?',
  'Our people kept it!': 'ወገኖቻችን ጠበቋት!',
  'And who will keep it now? ... Belay? What do you hear?': 'አሁንስ ማን ይጠብቃታል? ... በላይ? ምን ይሰማሃል?',
  'Birds. The fire. Children laughing, and the flag snapping in the wind.': 'ወፎች። እሳቱ። የልጆች ሣቅ፣ በነፋስ የሚውለበለበው ሰንደቅ ዓላማ።',
  'That is what a country sounds like when it is free. Learn the sound well, so you will know if it ever stops.':
    'ነፃ የሆነች አገር ድምፅዋ እንዲህ ነው። ድምፁን በደንብ ተማረው፤ አንድ ቀን ቢቆም እንድታውቅ።',
  'My story is told. Give it back to me one day, and wipe my mouth with bread!': 'ተረቴን መልሱ፣ አፌን በዳቦ አብሱ።',
  'Ababa, is it true that Balambaras Gebre was at Dogali?': 'አባባ፣ ባላምባራስ ገብሬ ዶጋሊ ነበሩ የሚባለው እውነት ነው?',
  'He was, and he carries it still. Go and hear it from him. He is in the training yard, and he says you hold that staff like a broom.':
    'ነበረ፤ አሁንም በልቡ ተሸክሞታል። ሄደህ ከእሱ ስማ። ልምምድ ሜዳው ላይ ነው፤ ያንን ዱላ እንደ መጥረጊያ ነው የምትይዘው ይላል።',

  /* ------------------------------------------------ Level One: training, the news, the trial */
  'So the goat-herd wants to be a lion.': 'ፍየል ጠባቂው አንበሳ መሆን አማረው ማለት ነው።',
  'Balambaras, my grandfather says you have faced the Italians. Were you afraid?': 'ባላምባራስ፣ አያቴ ጣሊያኖችን ገጥመዋል ይላሉ። ፈርተው ነበር?',
  'Only a fool is not. I was at Dogali. Their rifles spoke like thunder, and still we went forward, because our homes were behind us.':
    'የማይፈራ ሞኝ ብቻ ነው። ዶጋሊ ነበርኩ። ጠመንጃቸው እንደ ነጎድጓድ ጮኸ፤ እኛ ግን ወደ ፊት ሄድን፤ ቤታችን ከኋላችን ነበርና።',
  'Then teach me. I want to stand where you stood.': 'እንግዲያው ያስተምሩኝ። እርስዎ የቆሙበት መቆም እፈልጋለሁ።',
  'Good. But a lion does not begin with his teeth. He begins with his feet.': 'ጥሩ። አንበሳ ግን በጥርሱ አይጀምርም። በእግሩ ነው የሚጀምረው።',
  'Alemu! Take a staff. Show our friend how the ground tastes.': 'ዓለሙ! ዱላ ያዝ። ለወዳጃችን የመሬትን ጣዕም አሳየው።',
  'Hm. The broom has become a staff.': 'እም። መጥረጊያው ዱላ ሆነ።',
  'When your courage is full, do not hold it back. Let it out all at once, like the lion whose mane I wear.':
    'ወኔህ ሲሞላ አትያዘው። ጎፈሩን እንደ ለበስኩት አንበሳ በአንዴ ልቀቀው።',
  'People of the village! Hear me! I have run from the market road. The Italians have crossed the Mereb with soldiers and cannon!':
    'የመንደሩ ሰዎች! ስሙኝ! ከገበያው መንገድ ሮጬ መጣሁ። ጣሊያኖች ወታደርና መድፍ ይዘው መረብን ተሻግረዋል!',
  'God protect us. How far have they come?': 'እግዚአብሔር ይጠብቀን። እስከ የት ደርሰዋል?',
  'Ababa, will they come here too?': 'አባባ፣ እዚህም ይመጣሉ?',
  'Not while there are hands to stop them, little one.': 'የሚያቆማቸው እጅ እስካለ ድረስ አይመጡም የኔ ልጅ።',
  'Deep into Tigray. They have taken towns and raised their flag there. They say the whole land is theirs.':
    'ትግራይ ውስጥ ዘልቀዋል። ከተሞችን ይዘው ባንዲራቸውን ሰቅለዋል። አገሩ ሁሉ የእኛ ነው ይላሉ።',
  'Theirs? But we are here. We have always been here.': 'የእነሱ? እኛ ግን እዚህ አለን። ሁልጊዜም እዚህ ነበርን።',
  'What does the Emperor say? Speak, boy.': 'ጃንሆይ ምን አሉ? ተናገር አንተ ልጅ።',
  'The drums are beating the Emperor’s call in every market! An enemy has come, he says, and digs into our earth like a mole. He will not hand over his country.':
    'በየገበያው የጃንሆይ አዋጅ ነጋሪት እየተጎሰመ ነው! ጠላት መጥቷል፣ እንደ ፍልፈልም መሬታችንን እየቆፈረ ነው ይላሉ። አገሬን አሳልፌ አልሰጥም ብለዋል።',
  'And he says: “You who are strong, help me with your strength. You who are not, help me with your prayers.”':
    'ደግሞም እንዲህ ብለዋል፦ «ጉልበት ያለህ በጉልበትህ እርዳኝ፤ ጉልበት የሌለህ በኀዘን እርዳኝ።»',
  'Then it has come. Every one who can march, to the training yard. We leave with the new moon.':
    'እንግዲህ ጊዜው ደረሰ። መዝመት የሚችል ሁሉ ወደ ልምምድ ሜዳው። ጨረቃ ስትወጣ እንነሣለን።',
  'The birds. Ababa... the birds have stopped.': 'ወፎቹ። አባባ... ወፎቹ ዝም አሉ።',
  'Take me with you, Balambaras. I can carry water, messages, anything.': 'ይውሰዱኝ ባላምባራስ። ውኃ፣ መልእክት፣ ምንም ቢሆን እሸከማለሁ።',
  'You are young, Belay. War is not a song.': 'ገና ልጅ ነህ በላይ። ጦርነት ዘፈን አይደለም።',
  'Then test me. If I fall, I will stay with the goats.': 'እንግዲያው ይፈትኑኝ። ከወደቅኩ ከፍየሎቹ ጋር እቀራለሁ።',
  'Alemu! Tariku! Both of you. Do not be kind to him.': 'ዓለሙ! ታሪኩ! ሁለታችሁም። እንዳትራሩለት።',
  'Two of them. And still you stand.': 'ሁለት ነበሩ። አንተ ግን አሁንም ቆመሃል።',
  'My knees are shaking, Balambaras.': 'ጉልበቴ እየተንቀጠቀጠ ነው ባላምባራስ።',
  'So were mine, the first time. Put down the staff, Belay. A herder carries a staff.':
    'የእኔም በመጀመሪያው ቀን እንዲሁ ነበር። ዱላውን አስቀምጠው በላይ። ዱላ የሚይዝ እረኛ ነው።',
  'This was my first sword. My father placed it in my hand, as I place it in yours.':
    'ይህ የመጀመሪያው ሰይፌ ነበር። አሁን በእጅህ እንደማስቀምጠው፣ አባቴም በእጄ አስቀመጠልኝ።',
  'I will not shame it.': 'አላሳፍረውም።',
  'I know. Come, walk with me. The army is passing below the northern ridge, and we are going with it.':
    'አውቃለሁ። ና አብረን እንሂድ። ሠራዊቱ ከሰሜኑ ሸንተረር በታች እያለፈ ነው፤ እኛም አብረን እንሄዳለን።',
  'So many... The whole valley is walking.': 'እንዴት ብዙ ናቸው... ሸለቆው ሁሉ እየተራመደ ነው።',
  'From Shewa and Gojjam, from Wello and Harar, from Tigray. They do not all speak one tongue, Belay. But they all heard the same drum.':
    'ከሸዋና ከጎጃም፣ ከወሎና ከሐረር፣ ከትግራይ። ሁሉም አንድ ቋንቋ አይናገሩም በላይ። ሁሉም ግን አንድ ነጋሪት ሰሙ።',
  'Then I will learn every one of their songs before we reach the end of the road.': 'እንግዲያው መንገዱ ሳያልቅ የሁሉንም ዘፈን እማራለሁ።',

  /* ------------------------------------------------ Level One: village talk */
  'They say the new well by the church is sweet this year.': 'ከቤተ ክርስቲያኑ አጠገብ ያለው አዲሱ ጉድጓድ ዘንድሮ ውኃው ጣፋጭ ነው አሉ።',
  'Everything is sweet after the rains. Even my husband.': 'ከክረምት በኋላ ሁሉም ነገር ይጣፍጣል። ባሌም ሳይቀር።',
  'Hush, the boy is listening! Greet your mother for us, Belay.': 'እረ ዝም በይ፣ ልጁ እየሰማ ነው! እናትህን ሰላም በልልን በላይ።',
  'A trader came from the north. He sold his salt cheaply and would not say why he hurried.':
    'ከሰሜን አንድ ነጋዴ መጥቶ ነበር። ጨውን በርካሽ ሸጠ፤ ለምን እንደሚቸኩል ግን አልናገርም አለ።',
  'Traders always hurry. Let the child enjoy his morning.': 'ነጋዴ ሁልጊዜ ይቸኩላል። ልጁ ጠዋቱን ይደሰትበት ተይው።',
  'My brothers are sharpening their spears. All of them, even the youngest.': 'ወንድሞቼ ጦራቸውን እየሳሉ ነው። ሁሉም፣ ትንሹም ሳይቀር።',
  'Then we grind grain until our hands break. An army walks on bread.': 'እንግዲያው እኛም እጃችን እስኪዝል እንፈጫለን። ጦር የሚራመደው በእንጀራ ነው።',
  'Forty days I have walked from Gojjam. My feet are finished. My heart is not.': 'ከጎጃም አርባ ቀን በእግሬ ተጓዝኩ። እግሬ አልቋል። ልቤ ግን አላለቀም።',
  "This rifle was my father's ox, my mother's silver and two harvests. It must not miss.":
    'ይህ ጠመንጃ የአባቴ በሬ፣ የእናቴ ብር ጌጥና የሁለት ዓመት ምርት ነው። መሳት የለበትም።',
  'In Wello we say: the lion does not ask how many hyenas there are. He asks where.':
    'በወሎ እንዲህ እንላለን፦ አንበሳ ጅቦቹ ስንት ናቸው ብሎ አይጠይቅም። የት ናቸው ይላል እንጂ።',
  'My son is your age, little brother. He cried because I would not bring him.': 'ልጄ በአንተ ዕድሜ ነው ታናሽ ወንድሜ። አልወስድህም ስላልኩት አለቀሰ።',
  'Look at them, Belay. Farmers, priests, singers. Yesterday they held ploughs.': 'እያቸው በላይ። ገበሬዎች፣ ቄሶች፣ አዝማሪዎች። ትናንት ሞፈር ነበር የያዙት።',
  'When this is over I will sleep for a week and eat for two.': 'ይህ ሲያልቅ ሳምንት ሙሉ እተኛለሁ፤ የሁለት ሰውም እበላለሁ።',
  'Your grandfather is waiting by the fire. Do not make an old man wait.': 'አያትህ እሳቱ ዳር እየጠበቁህ ነው። ሽማግሌ አታስጠብቅ።',
  'I will not tell you to stay. I will only tell you to come back.': 'ቆይ አልልህም። ተመለስ ብቻ ነው የምልህ።',
  'I will come back, Emama.': 'እመለሳለሁ እማማ።',
  'When I was young, the ruler of Egypt sent an army with new rifles. Emperor Yohannes met it at Gundet, and again at Gura.':
    'በወጣትነቴ የግብፅ ገዢ አዲስ ጠመንጃ የታጠቀ ጦር ላከ። አፄ ዮሐንስ በጉንደት ገጠሙት፤ በጉራም ደገሙት።',
  'And they went home, Ababa?': 'ወደ አገራቸው ተመለሱ አባባ?',
  'Those who could. Nobody gave us our freedom, children. Your people kept it.': 'የቻሉት ተመለሱ። ነፃነታችንን ማንም አልሰጠንም ልጆች። ወገኖቻችሁ ጠበቁት።',
  'Learn it. Share it. And... and...': 'ተማራት። አካፍላት። እና... እና...',
  'And?': 'እና?',
  'Stand in front of it!': 'በፊቷ ቁም!',
  'She is six years old, Belay, and she is ahead of you.': 'ገና ስድስት ዓመቷ ነው በላይ፤ ግን ቀድማሃለች።',
  'Tell Dogali again, Ababa! Please!': 'የዶጋሊን እንደገና ይንገሩን አባባ! እባክዎ!',
  'Again? I told it yesterday, and the day before. Very well. Come close...': 'እንደገና? ትናንትም ከትናንት ወዲያም ነገርኳችሁ። ይሁን። ቀረብ በሉ...',
  "My stories will still be here tomorrow. Gebre's patience will not.": 'ተረቶቼ ነገም እዚሁ ናቸው። የገብሬ ትዕግሥት ግን አይቆይም።',
  'You have learned it, Belay, and you have shared it. Now comes the third way.': 'ተምረሃታል በላይ፣ አካፍለሃታልም። አሁን ሦስተኛው መንገድ መጣ።',
  'To stand in front of it.': 'በፊቷ መቆም።',
  'Listen, Belay. No birds. Remember what it sounded like, and bring that sound home.':
    'ስማ በላይ። ወፍ የለም። ድምፁ እንዴት እንደነበር አስታውስ፤ ያንን ድምፅ ወደ ቤት መልሰው።',
  'Greet your elders first. Then come and find me, goat-herd.': 'መጀመሪያ ሽማግሌዎችህን ሰላም በል። ከዚያ ወደ እኔ ና፣ ፍየል ጠባቂው።',
  "Steady hands. Steady breath. The rest is God's.": 'እጅህ ይጽና። ትንፋሽህ ይርጋ። የቀረው የእግዚአብሔር ነው።',
  'You cannot catch me, Belay! Nobody can!': 'አትይዘኝም በላይ! ማንም አይችልም!',
  'Will you come back and play when it is over?': 'ሲያልቅ ተመልሰህ ትጫወታለህ?',
  'I will. Practise your running.': 'እመለሳለሁ። ሩጫህን ተለማመድ።',
  'I am the fastest girl in the village. Bekele cries when I say it.': 'በመንደሩ ፈጣኗ ልጅ እኔ ነኝ። ይህን ስል በቀለ ያለቅሳል።',
  'I am not scared. My hands are only cold.': 'አልፈራሁም። እጄ ስለቀዘቀዘ ብቻ ነው።',
  'Hit the ball, Belay! One good strike with your staff!': 'ኳሱን ምታው በላይ! በዱላህ አንድ ጥሩ ምት!',
  'Take my ganna stick. It is lucky.': 'የገና ዱላዬን ውሰድ። ዕድለኛ ነው።',
  'At Christmas the whole village plays ganna, even the priests!': 'በገና መንደሩ ሁሉ ገና ይጫወታል፣ ቄሶቹም ሳይቀሩ!',
  'Ababa says brave means you are afraid and you stand. So I am standing.': 'አባባ ጀግንነት ማለት እየፈሩ መቆም ነው ይላሉ። ስለዚህ ቆሜያለሁ።',
  'I will be brave like my ancestors. I have decided.': 'እንደ አባቶቼ ጀግና እሆናለሁ። ወስኛለሁ።',
  'Ababa stopped the story in the middle. He never does that.': 'አባባ ተረቱን መሐል ላይ አቆሙት። እንዲህ አድርገው አያውቁም።',
  'Did you know there were cannon at Dogali? Cannon! And still we won.': 'ዶጋሊ ላይ መድፍ እንደነበረ ታውቃለህ? መድፍ! ሆኖም አሸነፍን።',
  'Now it is your turn to be in the story, Belay.': 'አሁን በተረቱ ውስጥ የመግባት ተራው ያንተ ነው በላይ።',
  'I was worse than you, once. Only once, and only for a day.': 'በአንድ ወቅት እኔ ካንተ የባስኩ ነበርኩ። አንድ ጊዜ ብቻ፣ ለአንድ ቀን ብቻ።',
  'If we march, I want you on my left side.': 'ከዘመትን በግራዬ እንድትሆን እፈልጋለሁ።',
  'Watch the shoulders, not the staff. The shoulders cannot lie.': 'ዱላውን ሳይሆን ትከሻውን ተመልከት። ትከሻ አይዋሽም።',
  'I have never seen the sea. They crossed one to come here. Why?': 'ባሕር አይቼ አላውቅም። እነሱ ግን ባሕር ተሻግረው መጡ። ለምን?',
  'I ran two days. In every market the drums were already beating.': 'ሁለት ቀን ሮጥኩ። በየገበያው ነጋሪቱ ቀድሞ እየተጎሰመ ነበር።',

  /* ------------------------------------------------ Level Two */
  'Your feet have earned a rest, Belay. Look behind you.': 'እግርህ ዕረፍት ይገባዋል በላይ። ወደ ኋላህ ተመልከት።',
  'A horse? For me, Balambaras?': 'ፈረስ? ለእኔ ባላምባራስ?',
  'His name is Koster. Speak to him softly and he will carry you to the end of the world. One day men may call you by his name: Abba Koster.':
    'ስሙ ኮስትር ነው። በለስላሳ ቃል አናግረው፤ እስከ ዓለም ዳርቻ ይወስድሃል። አንድ ቀን ሰዎች በስሙ አባ ኮስትር ብለው ይጠሩህ ይሆናል።',
  'Selam, Koster. I am only a goat-herd. Be patient with me.': 'ሰላም ኮስትር። እኔ ፍየል ጠባቂ ብቻ ነኝ። ታገሠኝ።',
  'Our scouts saw strangers near the rocks ahead. Mount up. We ride first, beneath the flag.':
    'ቃፊሮቻችን ከፊት ባሉት ዐለቶች አጠገብ እንግዳ ሰዎች አይተዋል። ተቀመጥ። ከሰንደቅ ዓላማው ሥር ሆነን እኛ እንቀድማለን።',
  'Halt! This road belongs to the King of Italy. Turn back.': 'ቁም! ይህ መንገድ የጣሊያን ንጉሥ ነው። ተመለሱ።',
  'This road was here before any king of Italy. It belongs to the people who walk on it.':
    'ይህ መንገድ ከየትኛውም የጣሊያን ንጉሥ በፊት እዚህ ነበረ። መንገዱ የሚሄዱበት ሰዎች ነው።',
  'You heard him. Beside me, Belay. Remember your feet!': 'ሰምታችሁታል። ከጎኔ በላይ። እግርህን አትርሳ!',
  'Let them run. A frightened man carries news faster than a drum.': 'ይሩጡ ተዋቸው። የፈራ ሰው ከነጋሪት ይልቅ ወሬ ያፈጥናል።',
  'They were not Italians, Balambaras. They looked like us.': 'ጣሊያኖች አልነበሩም ባላምባራስ። እኛን ይመስላሉ።',
  'Yes. Men from beyond the Mereb, paid to wear that coat. That is the saddest part of this war. Do not hate them.':
    'አዎ። ያንን ልብስ ለመልበስ የሚከፈላቸው ከመረብ ማዶ ያሉ ሰዎች ናቸው። የዚህ ጦርነት ትልቁ ሐዘን ይህ ነው። አትጥላቸው።',
  'Look what the leader dropped. A map. Their soldiers are digging in on a mountain ahead. Amba Alagi.':
    'አለቃቸው የጣለውን ተመልከት። ካርታ ነው። ወታደሮቻቸው ከፊታችን ባለ ተራራ ላይ እየመሸጉ ነው። አምባ አላጌ።',
  'Then that is where we are going.': 'እንግዲያው የምንሄደው ወደዚያ ነው።',

  /* ------------------------------------------------ Level Three */
  'Look up. Three walls of stone, four guns, and above them the summit. Major Toselli holds it for Italy.':
    'ወደ ላይ ተመልከት። ሦስት የድንጋይ ግንብ፣ አራት መድፍ፣ ከበላያቸው ጫፉ። ለጣሊያን የያዘው ሻለቃ ቶዜሊ ነው።',
  'It is so high, Balambaras.': 'እንዴት ከፍ ያለ ነው ባላምባራስ።',
  'A mountain is only a hill that people are afraid of. Ras Makonnen goes up the middle. Fitawrari Gebeyehu is already ahead of him.':
    'ተራራ ማለት ሰው የሚፈራው ኮረብታ ነው። ራስ መኮንን በመሐል ይወጣሉ። ፊታውራሪ ገበየሁም ቀድመዋቸዋል።',
  'Their rifle fires one bullet, then the man must load. Watch the red line. When it burns, be somewhere else.':
    'ጠመንጃቸው አንድ ጥይት ይተኩሳል፤ ከዚያ ሰውየው እንደገና መጉረስ አለበት። ቀዩን መስመር ተመልከት። ሲቀላ ሌላ ቦታ ሁን።',
  'Now show me what your body has learned. Quickly.': 'አሁን ሰውነትህ የተማረውን አሳየኝ። ፈጠን በል።',
  'For your mothers! For your fields! Forward!': 'ስለ እናቶቻችሁ! ስለ እርሻችሁ! ወደ ፊት!',
  'It is heavier than my sword.': 'ከሰይፌ ይከብዳል።',
  'It should be. A sword asks you to look at a man. This lets you forget to. Count every bullet, Belay, and know why you spent it.':
    'መክበድ አለበት። ሰይፍ ሰውን እንድታይ ያስገድድሃል። ይህ ግን እንድትረሳ ያደርግሃል። እያንዳንዱን ጥይት ቁጠር በላይ፤ ለምን እንደተኮስከውም እወቅ።',
  'The first wall is ours! Belay, did you see? They ran like goats! And look at you, with a rifle!':
    'የመጀመሪያው ግንብ የእኛ ሆነ! በላይ አየህ? እንደ ፍየል ሮጡ! አንተም ጠመንጃ ይዘህ!',
  'Tonight I eat for two. I promised you, little br': 'ዛሬ ማታ የሁለት ሰው እበላለሁ። ቃል ገብቼልህ ነበር ታናሽ ወን',
  'Desta? Desta, get up. We won the wall. Get up!': 'ደስታ? ደስታ ተነሥ። ግንቡን ያዝነው እኮ። ተነሥ!',
  'He is gone, Belay. He was twenty-two.': 'ሄዷል በላይ። ዕድሜው ሃያ ሁለት ነበር።',
  'Then I will wear his colours. He carried the flag this far. I will carry it to the top.':
    'እንግዲያው መታጠቂያውን እኔ እታጠቃለሁ። ሰንደቅ ዓላማውን እስከዚህ አደረሰው። እኔ እስከ ጫፍ አደርሰዋለሁ።',
  'A child. They send a child against the guns of Italy.': 'ልጅ። በጣሊያን መድፍ ላይ ልጅ ይልካሉ።',
  'My friend is lying by your wall. Lift your sword.': 'ጓደኛዬ ከግንብህ ሥር ወድቋል። ሰይፍህን አንሣ።',
  'Basta. It is finished. The Major is falling back. Please.': 'ባስታ። አበቃ። ሻለቃው እያፈገፈገ ነው። እባክህ።',
  'One bullet left. One bullet was enough for Desta.': 'አንድ ጥይት ቀርቷል። ለደስታም አንድ ጥይት በቅቶታል።',
  'Belay. Anger carried you up this mountain. Do not let it live in your house. He has laid down his sword.':
    'በላይ። ቁጣ ይህን ተራራ አወጣህ። በቤትህ ግን እንዲኖር አትፍቀድለት። ሰውየው ሰይፉን አስቀምጧል።',
  'His hands are shaking. He is afraid. So was I, this morning.': 'እጁ ይንቀጠቀጣል። ፈርቷል። እኔም ዛሬ ጠዋት ፈርቼ ነበር።',
  'Take his sword. Give him water.': 'ሰይፉን ውሰዱ። ውኃ ስጡት።',
  'I was so angry I could not see faces, Balambaras. Only uniforms. Then he looked up.':
    'በጣም ከመቆጣቴ የተነሣ ፊት ማየት አልቻልኩም ባላምባራስ። የደንብ ልብስ ብቻ። ከዚያ ቀና ብሎ አየኝ።',
  'I know. It is a fire. It can cook your food or burn your house. Tonight, weep for Desta. That is what the fire is for.':
    'አውቃለሁ። እሳት ነው። ምግብህን ሊያበስል፣ ወይም ቤትህን ሊያቃጥል ይችላል። ዛሬ ማታ ለደስታ አልቅስለት። እሳቱ ለዚህ ነው።',
  'I still have the bullet.': 'ጥይቱ አሁንም አለኝ።',
  'Keep it. Anyone can fire a rifle. Today you did the harder thing.': 'አስቀምጠው። ጠመንጃ ማንም ይተኩሳል። አንተ ዛሬ ከባዱን አደረግህ።',
  'Is it over now?': 'አሁን አበቃ?',
  'No. Italy will send a greater army. Emperor Menelik is coming north with all of Ethiopia behind him. There is a town called Adwa.':
    'አላበቃም። ጣሊያን ከዚህ የሚበልጥ ጦር ትልካለች። አፄ ምኒልክ መላ ኢትዮጵያን አስከትለው ወደ ሰሜን እየመጡ ነው። ዐድዋ የምትባል ከተማ አለች።',

  /* ------------------------------------------------ Level Five: the sky, 1936 */
  '...and there on the summit I planted the flag that Desta had carried. And I wept like a child, because I was one.':
    '...እዚያ ጫፉ ላይ ደስታ ይዞት የነበረውን ሰንደቅ ዓላማ ተከልኩ። እንደ ልጅም አለቀስኩ፤ ልጅ ነበርኩና።',
  'And then Adwa, Ababa? Tell us Adwa!': 'ከዚያስ ዐድዋ አባባ? የዐድዋን ይንገሩን!',
  'And then Adwa. But the coffee is ready, and Adwa is a long story.': 'ከዚያ ዐድዋ። ግን ቡናው ደርሷል፤ የዐድዋ ታሪክ ደግሞ ረጅም ነው።',
  'They say the Italians are back, Ababa. That they have carts of iron, and machines that fly.':
    'ጣሊያኖች ተመልሰው መጡ ይባላል አባባ። የብረት ጋሪና የሚበር መኪና አላቸው አሉ።',
  'I have seen their guns, little Belay. I have never seen... Quiet. Listen.': 'መድፋቸውን አይቻለሁ ትንሹ በላይ። እንዲህ ያለ ግን አይቼ... ዝም በሉ። ስሙ።',
  'Birds! Great iron birds!': 'ወፎች! ትላልቅ የብረት ወፎች!',
  'Those are not birds. Belay! Take the children to the rocks by the church road. Run!':
    'እነዚያ ወፎች አይደሉም። በላይ! ልጆቹን በቤተ ክርስቲያኑ መንገድ ወዳሉት ዐለቶች ውሰዳቸው። ሩጥ!',
  'Tsehay! Kebede!': 'ፀሐይ! ከበደ!',
  'Tsehay? She only went back for the water jar.': 'ፀሐይ? የውኃ እንስራዋን ልታመጣ ብቻ እኮ ነው የተመለሰችው።',
  'There were no soldiers here. Only us. They could see it was only us.': 'እዚህ ወታደር አልነበረም። እኛ ብቻ። እኛ ብቻ እንደሆንን ያያሉ።',
  'At Amba Alagi I could see the face of the man I fought. What man is this, who kills from the sky and never looks down?':
    'አምባ አላጌ ላይ የምዋጋውን ሰው ፊት አይ ነበር። ከሰማይ ሆኖ የሚገድል፣ ወደ ታችም የማያይ ይህ ምን ዓይነት ሰው ነው?',
  'I want them to look at me.': 'ዓይኔን እንዲያዩኝ እፈልጋለሁ።',
  'Gebre gave me this sword when I was your age. He told me anger is a fire. Cook with it, Belay. Do not burn.':
    'በአንተ ዕድሜ ሳለሁ ይህን ሰይፍ ገብሬ ሰጠኝ። ቁጣ እሳት ነው አለኝ። አብስልበት በላይ። አትቃጠልበት።',
  'Soldiers on the north path. Dejene, Abebe! Stand with the boy!': 'በሰሜኑ መንገድ ወታደሮች መጡ። ደጀኔ፣ አበበ! ከልጁ ጋር ቁሙ!',
  'They will come again tomorrow, with more. We cannot stay in the village.': 'ነገ በብዛት ሆነው ይመለሳሉ። መንደሩ ውስጥ መቆየት አንችልም።',
  'Have we lost, Ababa?': 'ተሸነፍን አባባ?',
  'They will take the towns and the roads. They will say the war is over. But who will tell the mountains?':
    'ከተሞቹንና መንገዶቹን ይይዛሉ። ጦርነቱ አበቃ ይላሉ። ግን ለተራሮቹ ማን ይነግራቸዋል?',
  'Then I will be in the mountains.': 'እንግዲያው እኔ ተራራው ላይ እሆናለሁ።',
  'My grandfather taught me by this same fire. A country is kept in three ways. Learn it. Share it. And if someone comes to take it...':
    'አያቴ በዚሁ እሳት ዳር አስተማሩኝ። አገር በሦስት መንገድ ትጠበቃለች። ተማራት። አካፍላት። ሊወስዳት የሚመጣ ካለም...',
  'Stand in front of it.': 'በፊቷ ቁም።',

  /* ------------------------------------------------ Level Four: Adwa */
  'Two armies are sleeping badly tonight. Ours has nearly eaten its last grain. So has theirs.':
    'ዛሬ ሌሊት ሁለት ጦር እንቅልፍ አጥቷል። የእኛ ስንቅ ሊያልቅ ነው። የእነሱም እንዲሁ።',
  'At Mekelle they had a fort, Balambaras. How did we win without breaking the walls?': 'መቀሌ ላይ ምሽግ ነበራቸው ባላምባራስ። ግንቡን ሳናፈርስ እንዴት አሸነፍን?',
  'Everyone looked at the walls. Empress Taytu looked at the spring. No water, no fort.':
    'ሁሉም ግንቡን ተመለከተ። እቴጌ ጣይቱ ግን ምንጩን ተመለከቱ። ውኃ ከሌለ ምሽግ የለም።',
  'Almaz says the women are filling every jar tonight.': 'አልማዝ ሴቶቹ ዛሬ ሌሊት እንስራውን ሁሉ እየሞሉ ነው ትላለች።',
  'Then go and help her. A man who has carried water knows what a battle costs.': 'እንግዲያው ሄደህ እርዳት። ውኃ የተሸከመ ሰው የጦርነትን ዋጋ ያውቃል።',
  'Take this gourd, Belay. Nobody fights thirsty, the Empress says. Your friends have not drunk since noon.':
    'ይህን ቅል ውሰድ በላይ። ተጠምቶ የሚዋጋ አይኖርም ብለዋል እቴጌ። ጓደኞችህ ከቀትር ጀምሮ አልጠጡም።',
  'God repay you, little brother. Look at my hands. Is it the cold, do you think?': 'እግዚአብሔር ይስጥልኝ ታናሽ ወንድሜ። እጆቼን እያቸው። ብርዱ ይሆን?',
  'Mine are shaking too. My grandfather says brave means you are afraid, and you stand.': 'የእኔም ይንቀጠቀጣሉ። አያቴ ጀግንነት ማለት እየፈሩ መቆም ነው ይላሉ።',
  'Then this must be the bravest army in the world.': 'እንግዲያው በዓለም ላይ እንደዚህ ያለ ጀግና ጦር የለም።',
  'I have four bullets left. I gave each of them a name.': 'አራት ጥይት ቀርቶኛል። ለእያንዳንዳቸው ስም አወጣሁላቸው።',
  'What names?': 'ምን የሚል ስም?',
  'My children’s. So that I do not waste one.': 'የልጆቼን ስም። አንዷንም እንዳላባክን።',
  'Leave some for Tariku. He says he is not thirsty. He is lying.': 'ለታሪኩም አስቀርለት። አልጠማኝም ይላል። ይዋሻል።',
  'Belay. The watchers heard boots in the dark. You have climbed after goats all your life. Climb now, and see who is coming.':
    'በላይ። ጠባቂዎቹ በጨለማ ውስጥ የጫማ ኮቴ ሰምተዋል። ዕድሜህን ሙሉ ፍየል ተከትለህ ተራራ ወጥተሃል። አሁንም ውጣ፤ ማን እንደሚመጣ እይ።',
  'Do not fight. Tonight your eyes are worth more than your sword.': 'አትዋጋ። ዛሬ ሌሊት ከሰይፍህ ይልቅ ዓይንህ ይበልጣል።',
  'Lanterns. So many! But they are all in one line. Where are the others?': 'ፋኖሶች። እንዴት ብዙ ናቸው! ግን ሁሉም በአንድ መስመር ናቸው። ሌሎቹስ የት አሉ?',
  'There, far off, behind the mountain. And there. They have lost each other in the dark.': 'ያውና በሩቅ፣ ከተራራው ጀርባ። እዚያም። በጨለማ ተጠፋፍተዋል።',
  'They keep looking at a paper, and then at the hill. It is the wrong hill! They do not know where they are.':
    'አንድ ወረቀት ያያሉ፣ ከዚያ ኮረብታውን ያያሉ። ኮረብታውን ተሳስተዋል! የት እንዳሉ አያውቁም።',
  'I must tell Gebre. Run, Belay. Run!': 'ለገብሬ መንገር አለብኝ። ሩጥ በላይ። ሩጥ!',
  'Balambaras! They are lost! One army has become four, and the first is alone on the wrong hill!':
    'ባላምባራስ! መንገድ ጠፍቷቸዋል! አንዱ ጦር አራት ሆኗል፤ የመጀመሪያውም በተሳሳተ ኮረብታ ላይ ብቻውን ነው!',
  'Do not tell me. Tell him.': 'ለእኔ አትንገረኝ። ለእሳቸው ንገር።',
  'Him? Whom?': 'ለእሳቸው? ለማን?',
  'The one who called you.': 'ለጠሩህ።',
  'Come closer, child. All night they bring me rumours. What did your own eyes see?': 'ቀረብ በል ልጄ። ሌሊቱን ሙሉ ወሬ ሲያመጡልኝ አደሩ። አንተ በዓይንህ ምን አየህ?',
  'Janhoy, the mountains have cut their army into pieces. The first piece stands alone, and it is lost.':
    'ጃንሆይ፣ ተራሮቹ ጦራቸውን ከፋፍለውታል። የመጀመሪያው ብቻውን ቆሟል፤ መንገድም ጠፍቶታል።',
  'You are very young. How can you be sure?': 'ገና ልጅ ነህ። እንዴት እርግጠኛ ሆንክ?',
  'I am a herder, Janhoy. I know what a lost flock looks like.': 'እረኛ ነኝ ጃንሆይ። የጠፋ መንጋ ምን እንደሚመስል አውቃለሁ።',
  'Then let us reach them before the sun does. And the water goes with us. No one will fight thirsty today.':
    'እንግዲያው ፀሐይ ሳትደርስባቸው እንድረስባቸው። ውኃውም አብሮን ይሄዳል። ዛሬ ተጠምቶ የሚዋጋ አይኖርም።',
  'I called my people, and a herder came out of the night. What is your name?': 'ሕዝቤን ጠራሁ፤ ከሌሊቱም ውስጥ አንድ እረኛ መጣልኝ። ስምህ ማን ነው?',
  'Belay.': 'በላይ።',
  'Go, Belay. Today every hill of this country stands beside you.': 'ሂድ በላይ። ዛሬ የዚህች አገር ኮረብታ ሁሉ ከጎንህ ይቆማል።',
  'This shield was with me at Dogali. It will not stop a bullet. It will stop anything a man can swing.':
    'ይህ ጋሻ ዶጋሊ አብሮኝ ነበር። ጥይት አያቆምም። ሰው የሚሰነዝረውን ሁሉ ግን ያቆማል።',
  'And you, Balambaras? What will you carry?': 'እርስዎስ ባላምባራስ? ምን ይይዛሉ?',
  'I have you. Zewde! Worku! Alemu! Tariku! Today you follow Belay.': 'እኔማ አንተ አለህልኝ። ዘውዴ! ወርቁ! ዓለሙ! ታሪኩ! ዛሬ በላይን ተከተሉ።',
  'Me? Worku is twice my age!': 'እኔን? ወርቁ ዕድሜው የእኔ እጥፍ ነው!',
  'And you found them in the dark while I slept. Lead, little brother. I will complain later.':
    'አንተ ግን እኔ ተኝቼ ሳለ በጨለማ አገኘሃቸው። ምራን ታናሽ ወንድሜ። በኋላ አማርራለሁ።',
  'For Desta! For everyone who walked here! With me!': 'ስለ ደስታ! እዚህ ድረስ ስለ መጡት ሁሉ! ተከተሉኝ!',
  'Belay! Down!': 'በላይ! ተኛ!',
  'It is only a leg. God gave me two.': 'እግር ብቻ ነው። እግዚአብሔር ሁለት ሰጥቶኛል።',
  'I will carry you down.': 'ተሸክሜ አወርድዎታለሁ።',
  'You will not. Turn round, Belay. Look at them. They are not looking at me. They are looking at you.':
    'አታወርደኝም። ዙር በላይ። እያቸው። እኔን አይደለም የሚያዩት። አንተን ነው።',
  'I have him. We carried the water up behind you, all the way. Now help me with the others.':
    'እኔ አለሁለት። ውኃውን ተሸክመን እስከዚህ ከኋላችሁ ተከተልን። አሁን ለሌሎቹ እርዳኝ።',
  'You give water to me? Look at my coat. I came with them.': 'ለእኔ ውኃ ትሰጠኛለህ? ልብሴን እየው። ከእነሱ ጋር ነው የመጣሁት።',
  'I see a man who is thirsty. Where is your home?': 'እኔ የማየው የተጠማ ሰው ነው። አገርህ የት ነው?',
  'Beyond the Mereb. My mother keeps goats.': 'ከመረብ ማዶ። እናቴ ፍየል ታረባለች።',
  'So does mine. Drink slowly.': 'የእኔም እናት እንዲሁ። ቀስ ብለህ ጠጣ።',
  'Acqua... per favore. Acqua.': 'አኳ... ፔር ፋቮሬ። አኳ።',
  'I do not know that word. But I know what it means.': 'ቃሉን አላውቀውም። ትርጉሙን ግን አውቀዋለሁ።',
  'Grazie. Grazie...': 'ግራዚዬ። ግራዚዬ...',
  'Did we take the guns? I only closed my eyes for a moment.': 'መድፎቹን ያዝናቸው? ዓይኔን ለአፍታ ብቻ ነው የጨፈንኩት።',
  'We took them. And you still say you are not thirsty?': 'ያዝናቸው። አሁንም አልጠማኝም ትላለህ?',
  'I lied. Alemu told you, didn’t he?': 'ዋሽቼ ነው። ዓለሙ ነገረህ አይደል?',
  'Belay! There is another brigade in the valley behind the hill. They fight well, and our line is bending!':
    'በላይ! ከኮረብታው ጀርባ ሸለቆው ውስጥ ሌላ ብርጌድ አለ። በርትተው ይዋጋሉ፤ መስመራችን እየተናጋ ነው!',
  'Do not look at me. What do you hear?': 'እኔን አትመልከት። ምን ይሰማሃል?',
  'Drums. Our drums.': 'ነጋሪት። የእኛ ነጋሪት።',
  'Then answer them.': 'እንግዲያው መልስላቸው።',
  'Who is that boy? Why do they all follow him?': 'ያ ልጅ ማን ነው? ሁሉም የሚከተሉት ለምንድን ነው?',
  'I herd goats. And this is our pasture.': 'ፍየል ጠባቂ ነኝ። ይህም የእኛ ግጦሽ ነው።',
  'Abba Koster! Abba Koster!': 'አባ ኮስትር! አባ ኮስትር!',
  'Why are they calling me by my horse’s name?': 'በፈረሴ ስም የሚጠሩኝ ለምንድን ነው?',
  'A leader is called by the horse that carries him. I told you that one day they might.': 'መሪ በሚሸከመው ፈረስ ስም ይጠራል። አንድ ቀን ይጠሩሃል ብዬህ ነበር።',
  'I have worn this mane for twenty years. Today it is too heavy for me, or you have grown. Bow your head.':
    'ይህን ጎፈር ሃያ ዓመት ለብሼዋለሁ። ዛሬ ከበደኝ፤ ወይም አንተ አድገሃል። ራስህን ዝቅ አድርግ።',
  'But I only carried water, and told four friends where to stand.': 'እኔ ግን ውኃ ብቻ ነው የተሸከምኩት፤ ለአራት ጓደኞቼም የት እንደሚቆሙ ነገርኳቸው።',
  'Yes. That is what a hero does. The rest is noise.': 'አዎ። ጀግና የሚያደርገው ይህንን ነው። ሌላው ጫጫታ ነው።',
  'So many did not get up, Balambaras. Theirs, and ours.': 'ስንቱ ሳይነሣ ቀረ ባላምባራስ። የእነሱም፣ የእኛም።',
  'Tomorrow we bury them, all of them. When people sing about today, you tell them that part too.':
    'ነገ ሁሉንም እንቀብራቸዋለን። ሰዎች ስለዛሬ ሲዘፍኑ፣ አንተ ይህንንም ንገራቸው።',
  'Now be still. What do you hear?': 'አሁን ጸጥ በል። ምን ይሰማሃል?',
  '...Birds.': '...ወፎች።',
  'Take that sound home, Belay. Your grandfather is waiting for it.': 'ያንን ድምፅ ወደ ቤት ውሰደው በላይ። አያትህ እየጠበቁት ነው።',
};
