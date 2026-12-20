// Independently structured ingredient and yield facts, not a reproduction of
// the source booklet, its directions, its nutrient tables or its illustrations.
export const GUIDELINE_DOCUMENT='https://cdn.who.int/media/docs/default-source/searo/bangladesh/national-dietary-guidelines-for-bangladesh.pdf#page=63';
export const RECIPE_BOOK='https://www.fao.org/fileadmin/user_upload/nutrition/docs/education/resources/by_country/Bangladesh/EN-Recipe_booklet_complementary_feeding_English.pdf';
const row=(en,bn,g,code=null,choice=false,usage='food')=>({en,bn,g,code,choice,usage});
const rice=g=>row('Rice','চাল',g,'01_0012',true);
const egg=g=>row('Egg','ডিম',g,'11_0001',true);
const oil=g=>row('Oil','তেল',g,'13_0012',true);
const water=(g,usage='food')=>row('Water','পানি',g,'14_0010',false,usage);
const lentil=g=>row('Dry lentil','শুকনা মসুর ডাল',g,'02_0008');
const carrot=g=>row('Carrot','গাজর',g,'03_0008');
const cowpea=g=>row('Tender cowpea','কচি বরবটি',g,'03_0011');
const spinach=g=>row('Spinach','পালংশাক',g,'04_0025');
const onion=g=>row('Onion','পেঁয়াজ',g,'03_0024');
const spices=g=>row('Spice blend (proportions unspecified)','মসলার মিশ্রণ (অনুপাত উল্লেখ নেই)',g);
const molasses=g=>row('Molasses / gur','গুড়',g,'15_0005',true);
const record=(id,en,bn,page,cookedG,servings,printedRawG,method,ageBand,rows,extra={})=>({id,en,bn,page,cookedG,servings,printedRawG,method,ageBand,rows,...extra});
export const GUIDELINE_RECIPE_FACTS=[
 record('chirar-polao','Chira pilaf','চিড়ার পোলাও',7,230,2,265,'mixed','9–23',[row('Dry rice flakes','শুকনা চিড়া',60,'01_0010'),egg(50),carrot(25),cowpea(20),spinach(10),onion(20),spices(5),oil(10),water(70,'discard')]),
 record('vegetable-khichuri','Vegetable khichuri','সবজি খিচুড়ি',9,280,3,510,'stew','6–23',[rice(40),lentil(20),row('Nut paste (type unspecified)','বাদামের পেস্ট (ধরন উল্লেখ নেই)',5,'06_0007',true),carrot(15),cowpea(15),spinach(15),oil(10),onion(20),spices(5),water(300),water(70,'discard')]),
 record('egg-suji','Egg suji','ডিম সুজি',11,180,3,290,'boil','6–23',[row('Wheat semolina','গমের সুজি',30,'01_0026'),egg(50),row('Ash gourd','চালকুমড়া',15,'03_0015'),carrot(10),molasses(15),oil(5),water(165)],{addedSugar:true}),
 record('egg-khichuri','Egg khichuri','ডিম খিচুড়ি',15,576,5,855,'stew','6–23',[rice(75),lentil(30),row('Potato','আলু',50,'05_0005',true),egg(50),row('Pumpkin','মিষ্টিকুমড়া',20,'03_0028'),spinach(20),oil(20),spices(5),onion(40),water(550)],{guideline:true}),
 record('pumpkin-soup','Pumpkin soup','মিষ্টিকুমড়ার স্যুপ',21,398,3,635,'boil','6–23',[row('Rice flour','চালের গুঁড়া',20),row('Potato','আলু',70,'05_0005',true),row('Pumpkin','মিষ্টিকুমড়া',100,'03_0028'),row('Cowpea (English) / pea (Bangla)','বরবটি (ইংরেজি) / মটর শুঁটি (বাংলা)',20),egg(50),row('Sugar','চিনি',10,'15_0008'),oil(15),water(350)],{guideline:true,addedSugar:true,issue:'Both booklet editions: the description lists wheat and chicken, but the ingredient table lists rice flour and egg. Not safe to present as a confirmed formulation.',issueBn:'দুই সংস্করণের বর্ণনায় গম ও মুরগি, কিন্তু উপকরণের সারণিতে চালের গুঁড়া ও ডিম। তাই নিশ্চিত রেসিপি হিসেবে ব্যবহার করা যাবে না।'}),
 record('suji-halwa','Suji halwa','সুজির হালুয়া',23,174,3,265,'boil','9–23',[row('Wheat semolina','গমের সুজি',20,'01_0026'),row('Milk','দুধ',200,'12_0008',true),row('Sugar','চিনি',20,'15_0008'),row('Coconut','নারকেল',10,'06_0006',true),carrot(15)],{addedSugar:true})
];
for(const r of GUIDELINE_RECIPE_FACTS){r.rows.forEach(Object.freeze);Object.freeze(r.rows);Object.freeze(r);}
Object.freeze(GUIDELINE_RECIPE_FACTS);
