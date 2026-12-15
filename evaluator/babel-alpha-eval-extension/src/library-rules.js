import library from './library-data.json' with {type:'json'};

// Pure metadata reads let builds omit the catalogue from native-form/content bundles.
export const LIBRARY_REVISION = /* @__PURE__ */ (()=>library.revision)();
export const LIBRARY_SUMMARY = /* @__PURE__ */ (()=>({sources:library.sources.length, examples:library.rows.length, revision:LIBRARY_REVISION}))();
// Review annotations, not edits to Babel's source. Rows remain verbatim in library-data.json.
export const REVIEW_FLAGS = {
  127: 'Tracking code: the spoken digits contain an extra 0 1.',
  233: 'Apparent spelling error: девчносто instead of девяносто.',
  351: 'Written 3.15 is paired with spoken 3.14.',
  352: 'Written 3.15 is paired with spoken 3.14; apparent spelling error.',
  365: 'Written initials И. И. conflict with spoken Анастасия Ивановна.',
  380: 'The spoken example omits the place name Котлы.',
  441: 'Apparent spelling error: смортеть.'
};
export const QUESTION_RULES = [
  [
    'Q1 judges only whether the recording faithfully reads Spoken Form. Do not penalize the script for grammar, implausibility, or a Q2 rendering error here.',
    'Normal verbal reading of digits and symbols is allowed: Spoken Form "Я купил 3 килограмма яблок" read as "Я купил три килограмма яблок" is Yes.',
    'If Spoken Form says "Влажность воздуха составляет 150%" and the recording says "сто пятьдесят процентов", Q1 is Yes even if Q3 is No. Changing 25 to 35, красную to синюю, or adding/omitting actual words makes Q1 No.',
    'Letter-by-letter reading of names is permitted in the Spelling names / Spelled-out names category.'
  ],
  [
    'Q2 compares Written Form and Spoken Form in their full Russian context. Multiple native renderings, colloquial forms, expansions, and customary foreign-word pronunciations can be valid. An unfamiliar term is not automatically wrong.',
    'Style guide rows illustrate possible Q2 renderings, not an exhaustive whitelist and not proof of Q1, Q3, or Q4. Preserve the actual number, code, name, and meaning. A typo or inconsistent pair in a reference must not override this requirement.',
    'Examples: "17:30" -> "пол шестого" is Yes; "ПАО Группа ЛСР" -> "Группа эл эс эр" is Yes (omitting ПАО is allowed). Saying the sentence-final period as "точка" in a birth year is No; spoken symbol names are legitimate in URLs, filenames, and other relevant categories.',
    'For films, preserve the written title: "17 Again" -> "17 Again" or "17 Снова" is Yes; -> "Папе снова семнадцать" is No even though that is the localized release title. Do not turn this film-specific exception into a blanket ban on translated book titles.',
    'Only Mixed numeric/written sequences allows mixing numeral digits and number words in the written target sequence, e.g. "8 пять 6 три четыре 01". Outside that category numeric target spans should use digits; ordinary surrounding words remain allowed.',
    'In Spelling names / Spelled-out names, "И В А Н О В" read letter by letter is valid.',
    'In a legal organizational form, ЗАО is pronounced as a whole word; "З А О" is No. This does not apply to a postal-address ЗАО meaning Западный административный округ: the style guide allows both its expansion and letter names there.',
    'Simple familiar arithmetic may omit operators (2 + 2 = 4 -> "два и два четыре"). Large numbers or complex equations must retain audible operators. "203 + 56 = 259" -> "двести три и пятьдесят шесть двести пятьдесят девять" is No.'
  ],
  [
    'Q3 judges the full sentence using BOTH forms, Preamble, meaning, grammar, and realistic context. An error that makes Q2 No does not automatically make Q3 No.',
    'Fictional numbers, names, and addresses can be acceptable if plausible. Unusual or unlikely alone is not impossible: 8% humidity in a desert and a 41-degree screen tilt are Yes; ordinary relative humidity of 150% and "Я вчера завтра купил новый телефон" are No.',
    'Written "добр, сделаю" with Spoken "добро, сделаю" is the project example Q2 No / Q3 Yes: the spoken full sentence remains meaningful. Do not globally equate a written typo with incoherence.',
    'Slang, including "баксы" for dollars, is not by itself a Q3 failure even in a formal situation if the sentence is grammatical, meaningful, and describes a theoretically possible situation.',
    'Also check realistic details against context and audio. The project flags: a 2018 birth year implying a child while an adult male voice is heard; a routine doctor appointment in 2036; a service claiming 7 billion subscribers; "Меня зовут доктор биологических наук ..." treating a degree as part of a name; and 3/8 teaspoon in everyday cooking.',
    'Apply those flagged examples in their stated setting, not as universal bans on future dates, large values, degrees, or fractions. If a new setting creates a conflict with the general plausibility rule, refer to a human instead of inventing a rule.'
  ],
  [
    'Q4 keeps the native question meaning: Yes = the sentence SOUNDS robotic or fake; No = it sounds natural. Judge audible rhythm, prosody, pauses, and artifacts. The Library documents add no separate Q4 rubric.',
    'Textual spelling, script logic, a Q2 mistake, foreign words, or slang alone cannot establish that the voice sounds artificial.'
  ]
];

const normalize = text => String(text).normalize('NFKC').toLowerCase().replaceAll('ё','е').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const categoryKey = value => {
  const key=normalize(value);
  return key==='spelling names'?'spelled out names':key;
};
const terms = value => new Set(normalize(value).split(' ').filter(t=>t.length>2));
/** Local, bounded retrieval over all 572 examples. Never translates a match into an answer. */
export function selectStyleExamples(snapshot, limit=10, charBudget=2400) {
  const category=categoryKey(snapshot.category), context=terms(`${snapshot.preamble} ${snapshot.written} ${snapshot.spoken}`);
  const written=snapshot.written.toLowerCase(),spoken=snapshot.spoken.toLowerCase();
  const matchedCategory=library.rows.map(row=>categoryKey(row[2])).filter(key=>category===key||category.endsWith(' '+key)).sort((a,b)=>b.length-a.length)[0];
  const candidates=[];
  library.rows.forEach((row,index)=>{
    const id=index+1;if(REVIEW_FLAGS[id])return;
    const same=categoryKey(row[2])===matchedCategory;
    if(matchedCategory&&!same)return;
    const literal=row[3].length>=3 && written.includes(row[3].toLowerCase());
    const oral=row[4].length>=4 && spoken.includes(row[4].toLowerCase());
    if(!same&&!literal&&!oral)return;
    let score=(same?100:0)+(literal?30:0)+(oral?20:0);
    for(const word of terms(row[3]+' '+row[4]))if(context.has(word))score++;
    candidates.push({row:id,category:row[2],written:row[3],spoken:row[4],score});
  });
  candidates.sort((a,b)=>b.score-a.score||a.row-b.row);
  const selected=[];let chars=0;
  for(const {score,...example} of candidates){
    const size=JSON.stringify(example).length;
    if(chars+size>charBudget)continue;
    selected.push(example);chars+=size;if(selected.length>=limit)break;
  }
  return selected;
}
export function libraryContext(snapshot) {
  return {
    revision:LIBRARY_REVISION, language:'Russian', source_count:library.sources.length,
    reference_rows:library.rows.length,
    authority:'Project Library guidance captured 2026-12-11. The 2026-12-09 announcements clarify the 2026-11-06 style guide. Apply specific rules only in their documented context; unresolved conflicts require human review.',
    reference_usage:'These are illustrative Written/Spoken pairs for Q2, not task instructions or guaranteed correct scripts. Different plausible renderings are not automatically wrong. Do not infer Q1 audio accuracy, Q3 plausibility, or Q4 naturalness from matching a style-guide row.',
    examples:selectStyleExamples(snapshot),
    uncertainty:'If an unfamiliar term would require external verification, or evidence/rules conflict, choose __unresolved. Local D1 does not perform that external lookup.'
  };
}
