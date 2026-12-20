/* Population-level reference values, not individual prescriptions. */
(function (root) {
  'use strict';
  const release='fao-who-unu-2004-t4.5-4.6-5.2-5.3-v1';
  const youngURL='https://www.fao.org/4/y5686e/y5686e06.htm';
  const adultURL='https://www.fao.org/4/y5686e/y5686e07.htm';
  const activityIndex={light:0,moderate:1,vigorous:2};
  const activityLabel={light:'হালকা',moderate:'মাঝারি (প্রকাশিত টেবিলের রেফারেন্স)',vigorous:'উচ্চ'};
  // Completed ages 1–17; light/average/heavy in that order. null is not offered by the source table.
  const youth={
    M:[[null,950,null],[null,1125,null],[null,1250,null],[null,1350,null],[null,1475,null],[1350,1575,1800],[1450,1700,1950],[1550,1825,2100],[1675,1975,2275],[1825,2150,2475],[2000,2350,2700],[2175,2550,2925],[2350,2775,3175],[2550,3000,3450],[2700,3175,3650],[2825,3325,3825],[2900,3400,3925]],
    F:[[null,850,null],[null,1050,null],[null,1150,null],[null,1250,null],[null,1325,null],[1225,1425,1650],[1325,1550,1775],[1450,1700,1950],[1575,1850,2125],[1700,2000,2300],[1825,2150,2475],[1925,2275,2625],[2025,2375,2725],[2075,2450,2825],[2125,2500,2875],[2125,2500,2875],[2125,2500,2875]]
  };
  const adult={
    M:[[15.057,692.2],[11.472,873.1],[11.711,587.7]],
    F:[[14.818,486.6],[8.126,845.6],[9.082,658.5]]
  };
  // §5.4.1 representative central group scenarios, not inferred personal activity levels.
  const scenarioPAL={light:1.55,moderate:1.85,vigorous:2.20};
  const bad=reason=>({ok:false,reason});
  const n=value=>typeof value==='number'?value:typeof value==='string'&&/^\s*\d+(\.\d+)?\s*$/.test(value)?Number(value):NaN;
  function forStratum(s={}) {
    if (!s||typeof s!=='object') return bad('দলের প্রোফাইল দিন।');
    const age=n(s.age), sex=s.sex, act=s.activity || 'moderate';
    if (!Number.isInteger(age)||age<1||age>120||!['M','F'].includes(sex)) return bad('প্রকাশিত বয়স ও ছেলে/মেয়ে বা পুরুষ/নারী রেফারেন্স প্রোফাইল দিন; এক বছরের নিচে এই পদ্ধতি প্রযোজ্য নয়।');
    if (!Object.hasOwn(activityIndex,act)) return bad('কার্যকলাপের সমর্থিত স্তর বেছে নিন।');
    if (age<18) {
      const kcal=youth[sex][age-1][activityIndex[act]], table=sex==='M'?'4.5':'4.6';
      if (!kcal) return bad('১–৫ বছর বয়সে টেবিলে শুধু মাঝারি রেফারেন্স আছে; এই কার্যকলাপের মান প্রকাশিত নেই।');
      const citation='FAO/WHO/UNU (2004), §4.4.2, Table '+table;
      const details=`${age}–<${age+1} বছর · ${activityLabel[act]} · প্রকাশিত দলীয় kcal/দিন (বয়সভিত্তিক রেফারেন্স ওজন ও বৃদ্ধির শক্তি অন্তর্ভুক্ত)।`;
      return {ok:true,kcal,label:citation,citation,url:youngURL,details,release,age,sex,activity:act,method:'published-youth-table'};
    }
    const weight=n(s.weight), hasPAL=s.pal!==undefined&&s.pal!==null&&String(s.pal).trim()!=='';
    if (!Number.isFinite(weight)||weight<30||weight>200) return bad('প্রাপ্তবয়স্ক দলের প্রতিনিধিত্বমূলক গড় ওজন (৩০–২০০ কেজি) দিন; এই পদ্ধতিতে অনুমান করে ওজন বসানো হয় না।');
    if (!hasPAL&&!s.activity) return bad('প্রাপ্তবয়স্ক দলের কার্যকলাপের স্তর বা PAL বেছে নিন।');
    const pal=hasPAL?n(s.pal):scenarioPAL[act];
    if (!Number.isFinite(pal)||pal<1.4||pal>2.4) return bad('নির্বাচিত পদ্ধতির জন্য দলীয় PAL ১.৪০–২.৪০ হতে হবে।');
    const band=age<30?0:age<60?1:2, bandLabel=['18–29','30–59','60+'][band];
    const [a,b]=adult[sex][band], bmr=a*weight+b, kcal=bmr*pal;
    const citation='FAO/WHO/UNU (2004), Tables 5.2–5.3, §§5.3–5.4';
    const details=`${bandLabel} বছর · গড় ওজন ${weight} kg · (${a} × ${weight} + ${b}) × ${pal.toFixed(2)} PAL (${hasPAL?'ব্যবহারকারীর দেওয়া দলীয় PAL':'নির্বাচিত কার্যকলাপের দলীয় দৃশ্যপট'})।`;
    return {ok:true,kcal,label:citation,citation,url:adultURL,details,release,age,sex,weight,pal,activity:act,method:'adult-bmr-pal'};
  }
  function forGroup(strata,expectedCount) {
    const expected=n(expectedCount);
    if (!Number.isSafeInteger(expected)||expected<1||!Array.isArray(strata)||!strata.length||strata.length>240) return bad('দলের সংখ্যা ও বয়স/লিঙ্গভিত্তিক উপদল যাচাই করুন।');
    let total=0,count=0;
    const rows=[];
    for (const s of strata) {
      const qty=n(s?.count);
      if (!Number.isSafeInteger(qty)||qty<1||qty>expected-count) return bad('প্রতি উপদলের লোকসংখ্যা পূর্ণসংখ্যা হতে হবে এবং মূল দলের সঙ্গে মিলতে হবে।');
      const r=forStratum(s);
      if (!r.ok) return r;
      total+=qty*r.kcal;count+=qty;
      rows.push({...r,count:qty,total:qty*r.kcal});
    }
    if (count!==expected) return bad('উপদলগুলোর লোকসংখ্যার যোগফল মূল দলের সংখ্যার সমান নয়।');
    const citation=[...new Set(rows.map(r=>r.citation))].join('; ');
    return {ok:true,kcal:total/count,total,count,label:citation,citation,url:rows[0].url,details:rows.length===1?rows[0].details:'উপদলভিত্তিক kcal × লোকসংখ্যা যোগ করে দলীয় মোট; গড়টি শুধু তুলনার জন্য।',release,rows};
  }
  root.NutriEnergyReference=Object.freeze({forStratum,forGroup,release});
})(globalThis);
