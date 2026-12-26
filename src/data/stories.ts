// ============================================================================
// STORIES
// Where a drink came from, for the ones with a history worth telling.
//
// Rules: written for this app, never copied. Each fact was checked against a
// published source (see docs/RECIPES.md). Where the famous version is doubtful, the
// story says so. People and cities are named; bars, hotels and brands are not.
// A drink with no entry simply has no story on its page.
// ============================================================================

export const STORIES: Record<string, string> = {
  // --- Whiskey -------------------------------------------------------------
  manhattan: 'In print by 1884, in several bar guides at once, so it was already popular. The tale that it was mixed for Winston Churchill’s mother at a banquet is a later legend.',
  'old-fashioned': 'In 1806 a New York newspaper explained a “cocktail” as spirits, sugar, water and bitters. By 1880, with bartenders adding liqueurs to everything, people asked for one the old-fashioned way, and the name stuck.',
  boulevardier: 'Named after a magazine for Americans in Paris, run by the writer Erskine Gwynne. Harry MacElhone printed the recipe there in 1927.',
  sazerac: 'A New Orleans drink from the 1800s, first made with French brandy and later with American rye. The recipe was written down before 1889 and printed only years afterward.',
  'vieux-carre': 'Mixed by Walter Bergeron, a New Orleans hotel bartender. The name is French for “old square”, the city’s French Quarter.',
  'whiskey-sour': 'Sailors knew spirits with citrus and sugar long before bars did. The first known mention of a whiskey sour is in a Wisconsin newspaper from 1870.',
  'mint-julep': 'It began as a kind of medicine: a Virginia play mentions it in 1770, and a doctor prescribed one in 1784. Kentucky later made it the drink of the horse races.',
  'gold-rush': 'T.J. Siegal asked for his usual bourbon sour in a new New York bar around 2000, but with the honey syrup he saw behind the counter. Three ingredients, and it became a modern classic.',
  penicillin: 'Sam Ross, an Australian bartender in New York, made it in 2005 by adding ginger and smoky Scotch to a Gold Rush. The name is a joke about how well it cures you.',
  'paper-plane': 'Made in 2008 by Sam Ross and Sasha Petraske for a friend’s bar in Chicago. It is built like a Last Word, and named after a song they kept playing at the time.',
  'rob-roy': 'A Manhattan with Scotch, named in New York in 1894 after an operetta about the Scottish outlaw. The same mixture had been printed in London ten years earlier.',
  'blood-and-sand': 'Named after the 1922 silent film in which Rudolph Valentino plays a bullfighter. First printed in London in 1930.',
  'rusty-nail': 'A 1937 trade fair in Britain served this mixture under the fair’s initials. It went by several names before Rusty Nail won.',
  'irish-coffee': 'Joe Sheridan, chef at a flying-boat terminal in the west of Ireland, put whiskey in the coffee of cold passengers in 1942 or 1943. A travel writer carried it to San Francisco in 1952.',
  'old-pal': 'Printed in Paris in the 1920s and credited to “Sparrow” Robertson, a sports editor who called everyone “my old pal”. The first version used sweet vermouth; dry came later.',
  brooklyn: 'One of five drinks named for the boroughs of New York. It dates from about 1910, faded after Prohibition and came back in the 1990s.',

  // --- Gin -----------------------------------------------------------------
  'dry-martini': 'It grew out of sweeter gin and vermouth drinks of the 1880s and got drier every decade: about 2 : 1 in the 1920s, 3 : 1 in the 1930s and 4 : 1 in the 1940s.',
  martinez: 'An 1884 bar guide describes it in one line: a Manhattan with gin in place of whiskey. The town of Martinez, California, claims it, but no record from the time proves that.',
  gibson: 'Printed in San Francisco in 1908 by William Boothby. At first the difference was no bitters; the onion became its signature later.',
  negroni: 'The story goes that in Florence, around 1919, Count Camillo Negroni asked for an Americano with gin in place of soda. There is little written proof, and another Negroni family claims it for a French general.',
  'white-negroni': 'In Bordeaux in 2001, the London bartender Wayne Collins could not find the usual bottles for a Negroni. He used two French aperitifs from a local shop.',
  gimlet: 'British through and through: in 1928 it was described simply as gin and a spot of lime. Raymond Chandler made it famous in his 1953 novel The Long Goodbye.',
  aviation: 'Printed in New York in 1916 by Hugo Ensslin. A London book of 1930 left out the violet, so for decades most Aviations were missing the sky color that explains the name.',
  'last-word': 'On a Detroit club’s menu in 1916, then nearly forgotten. Murray Stenson found it in a 1951 book, served it in Seattle in the 2000s, and bars around the world followed.',
  'white-lady': 'Harry MacElhone made a White Lady in London in 1919, with mint liqueur. The gin version we know was in print by 1930.',
  'corpse-reviver-2': 'Corpse revivers were a whole family of morning-after drinks, joked about since 1861. Number 2 is the one that lasted, printed in London in 1930.',
  'french-75': 'Named after a quick-firing French field gun of the First World War. It was printed in 1922 simply as the “75”, and settled into today’s recipe during that decade.',
  'bees-knees': 'In 1920s slang, the best there is. Two people get the credit: Frank Meier, a bartender in Paris, and Margaret Brown, the American who survived the Titanic.',
  'clover-club': 'Named after a men’s club that met in Philadelphia from 1882. It was in bar guides by about 1909, well before anyone called pink drinks unserious.',
  southside: 'The name points to either Chicago’s South Side or a sportsmen’s club on Long Island. Both stories have been told for years, and neither has been proved.',
  'hanky-panky': 'Ada Coleman, head bartender at a grand London hotel, made it for the actor Charles Hawtrey when he asked for something with a bit of punch. She told the story herself in 1925.',
  'monkey-gland': 'Made in Paris in the 1920s by Harry MacElhone. It mocks a fashionable doctor of the day, Serge Voronoff, who claimed that monkey gland transplants made people younger.',
  bramble: 'Dick Bradsell made it in London in 1984, thinking of the blackberries he picked as a boy on the Isle of Wight.',
  'gin-rickey': 'From Washington, D.C., in the 1880s, and named after Colonel Joe Rickey, a lobbyist. He drank his with whiskey; gin took over.',
  'tom-collins': 'In 1874 a prank swept America: friends told you that a Tom Collins was in the next bar, insulting you. People went to look, and soon could order one.',
  'ramos-gin-fizz': 'Henry C. Ramos invented it in New Orleans in 1888. At Mardi Gras in 1915 he needed a line of 35 “shaker boys”, passing the shakers along until their arms gave out.',
  'singapore-sling': 'Credited to Ngiam Tong Boon, a hotel bartender in Singapore, some time before 1915. Gin slings were served there earlier, so he may have improved it more than invented it.',
  vesper: 'Ian Fleming let James Bond invent it in his first novel, in 1953. A friend had mixed it for Fleming, who later tried one and called it unpalatable.',
  'pegu-club': 'The house drink of a club for British officers and officials near Rangoon, now Yangon. It was in print by 1923 and came back into fashion in New York in the 2000s.',
  'gin-basil-smash': 'Jörg Meyer made it in Hamburg in 2008. A whole handful of basil goes into the shaker, which is why it is so green.',
  'angel-face': 'First printed in London in 1930, in Harry Craddock’s famous cocktail book.',
  'gin-tonic': 'Tonic water began as a way to take quinine, a bitter malaria medicine. The bottled kind went on sale in 1858, and the British in India found that gin helped.',

  // --- Rum and cane --------------------------------------------------------
  daiquiri: 'Usually credited to Jennings Cox, an American mining engineer near the Cuban village of Daiquirí, around 1898. A Navy doctor, Lucius Johnson, brought it to Washington in 1909.',
  'hemingway-daiquiri': 'Ernest Hemingway liked the Daiquiris in Havana but wanted more rum and no sugar. Later bartenders added grapefruit and cherry liqueur to make it a drink for everyone else.',
  mojito: 'From Cuba. Older mixtures of raw rum, lime, sugar and mint were taken as medicine, which is why some trace it back to the pirates of the 1500s. The drink in the tall glass is much younger.',
  'cuba-libre': '“Free Cuba” was the slogan of the independence movement. Cola reached the island from the United States soon after the war of 1898, and somebody added rum and lime.',
  'mai-tai': 'Victor Bergeron said he made it in Oakland, California, in 1944. His rival Donn Beach claimed an earlier one from 1933, but the recipe the world copied is Bergeron’s.',
  zombie: 'Donn Beach served it in Hollywood in 1934, kept the recipe secret and allowed two per customer. This is a lighter one: the original held far more rum than anyone needs.',
  'jungle-bird': 'The welcome drink at a Kuala Lumpur hotel in the 1970s, made by Jeffrey Ong. Guests could see tropical birds in the aviary from the bar.',
  'pina-colada': 'The words mean “strained pineapple”. Rum, pineapple and coconut were known in the Caribbean by 1950; a San Juan hotel says Ramón Marrero perfected it there in 1954.',
  'planters-punch': 'An old Jamaican punch with its recipe in a rhyme: sour, sweet, strong, then weak. A London magazine printed a version in 1878.',
  'el-presidente': 'The favorite of 1920s Havana, and named after one of two Cuban presidents. An American bartender, Eddie Woelke, is often credited, though it may be older than his arrival.',
  'mary-pickford': 'Named after the silent film star. She is said to have been served it in Havana in the 1920s, while visiting with Douglas Fairbanks.',
  'old-cuban': 'Neither old nor Cuban. Audrey Saunders made it in New York in 2001 by giving a Mojito aged rum and sparkling wine.',
  caipirinha: 'Brazil’s national drink, probably from the countryside of São Paulo around 1918. The name is a fond word for a country person.',
  hurricane: 'Known since the 1930s, when it was not always made with rum. New Orleans adopted it, along with the curved glass shaped like a storm lamp.',
  'between-the-sheets': 'A Sidecar with rum added, usually credited to Harry MacElhone in Paris. Others place it in London around 1921.',
  'hot-buttered-rum': 'A colonial American winter drink. A best-selling novel of 1937 brought it back, and tiki bars kept it going.',
  'ti-punch': 'From the French Caribbean, where the host sets out rum, lime and syrup and lets you mix your own. The saying is “each prepares their own death”.',

  // --- Agave ---------------------------------------------------------------
  margarita: 'Margarita is Spanish for “daisy”, an old family of drinks made with spirit, citrus and liqueur. Many people claim it. A London book printed the same mixture under another name in 1937, and the Margarita was in American print by 1953.',
  'tequila-sunrise': 'An Arizona hotel served an earlier one with black currant. The orange and grenadine version comes from two young bartenders near San Francisco, Bobby Lozoff and Billy Rice, in the early 1970s.',
  'naked-and-famous': 'Joaquín Simó made it in New York in 2011. It crosses a Last Word with a Paper Plane, and smoke wins.',

  // --- Vodka ---------------------------------------------------------------
  'moscow-mule': 'A sales idea from 1941: an American with vodka nobody wanted met a man with too much ginger beer. The copper mug made it easy to recognize.',
  'bloody-mary': 'Fernand Petiot is said to have mixed vodka and tomato juice in Paris in the 1920s and spiced it up later in New York. The comedian George Jessel claimed it too.',
  cosmopolitan: 'Toby Cecchini made this version in New York in 1988, improving a rougher drink that had come from the West Coast. Television made it famous ten years later.',
  'espresso-martini': 'Dick Bradsell made it in London in the 1980s and called it a Vodka Espresso. It is not a Martini at all; it only borrowed the glass and, later, the name.',
  'black-russian': 'Made in Brussels in 1949 by Gustave Tops for Perle Mesta, the American ambassador to Luxembourg. The only Russian thing about it is the vodka.',
  'white-russian': 'A Black Russian with cream, in print in California by 1965. A 1998 film about a bowler in a bathrobe brought it back.',
  screwdriver: 'The name was in use in Turkey by the 1940s. The popular story says that workers stirred their vodka and juice with whatever was in the toolbox.',
  'lemon-drop': 'Made in San Francisco in the 1970s by Norman Jay Hobday, and named after the candy.',
  'long-island-iced-tea': 'Robert Butt says he made it on Long Island in 1972, for a contest that called for orange liqueur. A town in Tennessee claims an older one from the 1920s.',
  'passion-fruit-martini': 'Douglas Ankrah made it in London in 2002. By 2018 it was reported to be the most ordered cocktail in Britain.',
  'french-martini': 'Not French, and not a Martini. It comes from New York in the 1980s, and the name comes from the French raspberry liqueur.',
  kamikaze: 'Probably named after the pilots of the Second World War. It was a one-gulp shooter for years before anyone served it in a stemmed glass.',

  // --- Brandy --------------------------------------------------------------
  sidecar: 'Printed in 1922 in two London bar guides, and named after the motorcycle attachment. Harry MacElhone first credited a colleague, Pat MacGarry, and in later editions credited himself.',
  'brandy-crusta': 'Joseph Santini invented it in New Orleans in the 1850s and named it for the crust of sugar on the rim. Printed in 1862, it was one of the first cocktails with citrus.',
  'pisco-sour': 'Victor Morris, an American who ran a bar in Lima, usually gets the credit. But a Peruvian cookbook of 1903 already had pisco with egg white, lime and sugar.',
  'jack-rose': 'A New Jersey bartender got the credit in 1905, and New Jersey is apple brandy country. Hemingway’s narrator orders one in The Sun Also Rises.',
  'brandy-alexander': 'The first Alexanders used gin; one was printed in New York in the 1910s. Brandy came later and suited the chocolate and cream better.',
  stinger: 'American, from around 1890. By tradition it is the last drink of the evening.',
  'horses-neck': 'It began as ginger ale with a long curl of lemon peel and no alcohol. By the 1910s you could ask for one “with a kick”.',
  eggnog: 'Its ancestor is posset, hot milk with ale or wine, which medieval Europeans took for colds. The word eggnog is American, from around 1775.',

  // --- Wine and aperitif ---------------------------------------------------
  americano: 'An Italian aperitif of the 1800s that joined a bitter from Milan with a vermouth from Turin. Add gin in place of soda and you have a Negroni.',
  'aperitivo-spritz': 'From the Veneto in Italy, where wine was let down with a splash of water. Bitter liqueur joined in Venice around 1920, and the rest of the world in the 2010s.',
  adonis: 'Named after a Broadway musical that opened in 1884 and passed 500 performances, a record worth a drink.',
  bamboo: 'Credited to Louis Eppinger, who ran a hotel bar in Yokohama from about 1890. A Bamboo was mentioned in writing in 1886, though, before he got to Japan.',
  'champagne-cocktail': 'Already in the first American bar guide, printed by Jerry Thomas in 1862. The brandy came later.',
  bellini: 'Giuseppe Cipriani mixed it in Venice between 1934 and 1948. The pink reminded him of a painting by Giovanni Bellini.',
  mimosa: 'Often credited to Paris in the 1920s. London had almost the same drink in 1921, with more wine and less juice.',
  'kir-royale': 'Félix Kir, mayor of Dijon, served white wine with black currant to every visitor, and the drink took his name. With sparkling wine it is “royale”.',
  'black-velvet': 'Said to have been first poured in a London club in 1861, when Prince Albert died and even the champagne had to wear black.',
  garibaldi: 'Red bitters from the north of Italy and oranges from the south, named after the general who helped unite the two.',
  'trinidad-sour': 'It uses bitters by the ounce, not the drop. Giuseppe González entered it in a contest in 2009, did not reach the top ten, and ended up with a modern classic.',

  // --- Creamy --------------------------------------------------------------
  grasshopper: 'A New Orleans bar owner, Philip Guichet, is said to have invented it in 1918. The American South took to it in the 1950s.',
};
