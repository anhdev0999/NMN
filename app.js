'use strict';
const $=id=>document.getElementById(id), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function renderNav(){
 let oldScroll=$("folders").scrollTop;let query=$('search').value.toLowerCase(),filter=$('filter').value,cat='',html='';
 const glyph={todo:'○',draft:'◐',done:'✓',defer:'Ⅱ',na:'—'};
 for(const d of defs){
  let r=rec(d.id),s=effective(d,r);
  if(!(d.title+' '+d.sub+' '+d.category).toLowerCase().includes(query))continue;
  if(filter==='done'&&s!=='done'||filter==='todo'&&!['todo','draft'].includes(s)||filter==='defer'&&!['defer','na'].includes(s))continue;
  if(cat!==d.category){cat=d.category;html+=`<div class="groupname"><span></span>${esc(cat)}</div>`;}
  html+=`<button class="folder ${active===d.id?'active':''}" data-id="${d.id}"><span class="folder-icon">▤</span><span class="foldertext"><strong>${esc(d.title)}</strong><small>${esc(d.sub)}</small></span><span class="folder-status ${s}" title="${statuses[s]}">${glyph[s]}</span></button>`;
 }
 $('folders').innerHTML=html||'<p class="empty">Không tìm thấy thang đánh giá phù hợp.</p>';
 $('folders').querySelectorAll('button').forEach(b=>b.onclick=()=>{active=b.dataset.id;renderNav();renderDetail();$('detail').scrollIntoView({behavior:'smooth',block:'start'});});
 $("folders").scrollTop=oldScroll;const folderCount=document.querySelector('.folder-count');if(folderCount)folderCount.textContent=defs.length;
  let n=defs.filter(d=>effective(d,rec(d.id))==='done').length;
 $('progressText').textContent=`${n}/${defs.length}`;$('progress').max=defs.length;$('progress').value=n;
 $('doneCount').textContent=n;$('todoCount').textContent=defs.filter(d=>['todo','draft'].includes(effective(d,rec(d.id)))).length;
}
function xmlEscape(s){
 return String(s??'').replace(/[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu,'')
  .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
}
function wordPara(text,style=''){
 return `<w:p>${style?`<w:pPr><w:pStyle w:val="${style}"/></w:pPr>`:''}<w:r><w:t xml:space="preserve">${xmlEscape(text)}</w:t></w:r></w:p>`;
}
function wordTable(rows){
 let out='<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblBorders><w:top w:val="single" w:sz="4" w:color="CBD5E1"/><w:left w:val="single" w:sz="4" w:color="CBD5E1"/><w:bottom w:val="single" w:sz="4" w:color="CBD5E1"/><w:right w:val="single" w:sz="4" w:color="CBD5E1"/><w:insideH w:val="single" w:sz="4" w:color="CBD5E1"/><w:insideV w:val="single" w:sz="4" w:color="CBD5E1"/></w:tblBorders></w:tblPr><w:tblGrid><w:gridCol w:w="4600"/><w:gridCol w:w="4400"/></w:tblGrid>';
 rows.forEach((row,i)=>{
  out+='<w:tr><w:trPr><w:cantSplit/>'+(i===0?'<w:tblHeader/>':'')+'</w:trPr>';
  row.forEach((value,j)=>{
   out+=`<w:tc><w:tcPr><w:tcW w:w="${j===0?'4600':'4400'}" w:type="dxa"/>${i===0?'<w:shd w:fill="E8F3FB"/>':''}</w:tcPr>${wordPara(String(value))}</w:tc>`;
  });
  out+='</w:tr>';
 });
 return out+'</w:tbl>';
}
const crcTable=(()=>{
 const table=new Uint32Array(256);
 for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=(c&1)?(0xEDB88320^(c>>>1)):(c>>>1);table[n]=c>>>0;}
 return table;
})();
function crc32(bytes){
 let c=0xFFFFFFFF;
 for(let i=0;i<bytes.length;i++)c=crcTable[(c^bytes[i])&0xFF]^(c>>>8);
 return (c^0xFFFFFFFF)>>>0;
}
function makeStoredZip(files){
 const encoder=new TextEncoder(),localParts=[],centralParts=[];
 let offset=0;
 const u16=n=>{const a=new Uint8Array(2);new DataView(a.buffer).setUint16(0,n,true);return a;};
 const u32=n=>{const a=new Uint8Array(4);new DataView(a.buffer).setUint32(0,n>>>0,true);return a;};
 const join=parts=>{let size=parts.reduce((n,p)=>n+p.length,0),out=new Uint8Array(size),at=0;for(const p of parts){out.set(p,at);at+=p.length;}return out;};
 for(const [name,content] of Object.entries(files)){
  const nameBytes=encoder.encode(name),data=encoder.encode(content),crc=crc32(data),size=data.length;
  const local=join([u32(0x04034b50),u16(20),u16(0),u16(0),u16(0),u16(33),u32(crc),u32(size),u32(size),u16(nameBytes.length),u16(0),nameBytes,data]);
  localParts.push(local);
  const central=join([u32(0x02014b50),u16(20),u16(20),u16(0),u16(0),u16(0),u16(33),u32(crc),u32(size),u32(size),u16(nameBytes.length),u16(0),u16(0),u16(0),u16(0),u32(0),u32(offset),nameBytes]);
  centralParts.push(central);offset+=local.length;
 }
 const localData=join(localParts),centralData=join(centralParts);
 const end=join([u32(0x06054b50),u16(0),u16(0),u16(centralParts.length),u16(centralParts.length),u32(centralData.length),u32(localData.length),u16(0)]);
 return new Blob([localData,centralData,end],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
}
function downloadDocx(report){
 let docBody=wordPara('PHIẾU LƯỢNG GIÁ PHỤC HỒI CHỨC NĂNG SAU NHỒI MÁU NÃO','Title')+wordPara('Bản 1.1 · Nhận xét tự động dựa trên dữ liệu nhập. Cần đối chiếu với khám lâm sàng và phiếu chuẩn.','Note');
 Object.entries(report.patient||{}).forEach(([k,v])=>{docBody+=wordPara(`${k}: ${v}`);});
 (report.sections||[]).forEach((s,i)=>{
  docBody+=wordPara(`${i+1}. ${s.title||''}`,'Heading1');
  docBody+=wordPara(`Trạng thái: ${s.status||''}`);
  docBody+=wordPara(`Kết quả: ${s.result||''}`);
  const rows=[['Nội dung','Ghi nhận']];
  (s.rows||[]).forEach(row=>{if(Array.isArray(row)&&row.length===2)rows.push([String(row[0]),String(row[1])]);});
  if(rows.length>1)docBody+=wordTable(rows);
  if(s.note)docBody+=wordPara(`Ghi chú: ${s.note}`);
  if(s.source)docBody+=wordPara(`Tham khảo: ${s.source}`,'Note');
 });
 docBody+=wordPara('Người thực hiện: ........................................      Người kiểm tra: ........................................');
 const ns='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
 const documentXml=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="${ns}"><w:body>${docBody}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134"/></w:sectPr></w:body></w:document>`;
 const styles=`<?xml version="1.0" encoding="UTF-8"?><w:styles xmlns:w="${ns}"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/><w:sz w:val="22"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="90" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style><w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:pPr><w:keepNext/><w:spacing w:after="240"/></w:pPr><w:rPr><w:b/><w:color w:val="124C53"/><w:sz w:val="32"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:pPr><w:keepNext/><w:spacing w:before="260" w:after="110"/></w:pPr><w:rPr><w:b/><w:color w:val="124C53"/><w:sz w:val="26"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Note"><w:name w:val="Note"/><w:rPr><w:color w:val="475569"/><w:sz w:val="18"/></w:rPr></w:style></w:styles>`;
 const files={
  '[Content_Types].xml':'<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>',
  '_rels/.rels':'<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
  'word/document.xml':documentXml,
  'word/styles.xml':styles,
  'word/_rels/document.xml.rels':'<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'
 };
 const blob=makeStoredZip(files),url=URL.createObjectURL(blob),a=document.createElement('a');
 const safeName=String(report.filename||'PHCN').replace(/[^a-zA-Z0-9_-]/g,'')||'PHCN';
 a.href=url;a.download=safeName+'.docx';document.body.appendChild(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),1500);
}

function dateTag(value){
 const match=String(value||'').match(/^(\d{4})-(\d{2})-(\d{2})/);
 if(match)return `${match[1]}${match[2]}${match[3]}`;
 const now=new Date();return `${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}`;
}
function formatDateTimeForDocx(value){
 const match=String(value||'').match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
 return match?`${match[3]}/${match[2]}/${match[1]} ${match[4]}:${match[5]}`:(value||'Chưa nhập');
}
function safePatientCode(value){return String(value||'Khong_ma').trim().replace(/[^a-zA-Z0-9_-]+/g,'_').replace(/^_+|_+$/g,'')||'Khong_ma';}
const urls=["https://www.ninds.nih.gov/health-information/stroke/assess-and-treat/nih-stroke-scale","https://www.glasgowcomascale.org/faq/","https://www.sralab.org/sites/default/files/2017-07/barthel.pdf#page=1","https://strokengine.ca/wp-content/uploads/2020/07/mrs.pdf#page=1","https://www.sralab.org/sites/default/files/2018-04/3785-62959-2-SP.pdf#page=1","https://www.sralab.org/sites/default/files/2017-06/Modified%20Ashworth%20Scale%20Instructions.pdf#page=1","https://www.ukri.org/councils/mrc/facilities-and-resources/find-an-mrc-facility-or-resource/mrc-muscle-scale/","https://www.strokebestpractices.ca/recommendations/acute-stroke-management/inpatient-prevention-and-management-of-complications-following-stroke","https://www.sralab.org/sites/default/files/2017-06/Postural-Assessment-Scale-for-Stroke-Patients-PASS.pdf#page=1","https://www.sralab.org/rehabilitation-measures/trunk-control-test"], defs=[]
const Q=(label,s,keys)=>({label,ops:s.split('|').map((x,i)=>[String(keys?.[i]??i),x])})
const T=label=>({label}), obs=(label,s)=>({label,ops:s.split('|').map(x=>[x,x])})
let category='01 · Khám tại giường'
function add(id,title,sub,hint,src,fs,max=0,motion=false){defs.push({id,title,sub,hint,src,fs,max,motion,category})}
add('bed','Hỏi bệnh & giao tiếp','Quan sát tại giường','Hỏi từng câu ngắn, chờ đáp ứng. Thử xác lập tín hiệu có / không bằng câu đã biết đáp án. Ghi nguyên văn phản ứng và nguồn tin. Mở mắt đơn thuần chưa chứng minh hiểu lời.',7,[
obs('Nguồn thông tin','Người bệnh|Người chăm sóc|Hồ sơ|Quan sát trực tiếp|Phối hợp nhiều nguồn'),T('Lần cuối còn bình thường, diễn biến, can thiệp đã thực hiện'),T('Trước đột quỵ, bác tự đi lại và tự chăm sóc được đến đâu?'),obs('Bác nhìn về phía cháu được không?','Nhìn theo ổn định|Đôi lúc nhìn theo|Chưa thấy đáp ứng|Khó xác định'),obs('Bác nhắm mắt rồi mở mắt giúp cháu nhé.','Thực hiện đúng|Một phần|Chưa thực hiện|Không thể kiểm tra'),T('Cách biểu đạt có / không, độ nhất quán và trở ngại nghe, nhìn, nói'),T('Bác có đau hay khó chịu ở đâu không? Ghi cả dấu hiệu quan sát được.')])
add('safe','Sinh hiệu & nuốt','Kiểm tra trước lượng giá','Chỉ ghi nhận kết quả sàng lọc nuốt của nhân viên đã được đào tạo. Chưa sàng lọc thì không tự cho thử nước, thức ăn hay thuốc đường miệng. Tuân theo chỉ định của ê-kíp.',7,[
T('Huyết áp (mmHg) và tư thế đo'),T('Mạch (lần/phút)'),T('Nhịp thở (lần/phút)'),T('SpO₂ (%) và hỗ trợ oxy'),T('Nhiệt độ (°C)'),obs('Sàng lọc nuốt','Chưa thực hiện / chưa rõ|Đạt theo phiếu chuyên môn|Không đạt|Chờ đánh giá thêm'),T('Công cụ, thời điểm, chỉ định dinh dưỡng và giới hạn vận động')])
add('gcs','Glasgow · GCS','Ý thức · 3–15 điểm','Ghi đáp ứng tốt nhất ở từng thành phần. Chỉ dùng NT khi có yếu tố cản trở đánh giá và ghi lý do. Không tự gán V1 khi người bệnh không nói được.',1,[
Q('E · Mở mắt','Không đáp ứng|Khi kích thích áp lực|Khi nghe tiếng|Tự nhiên|Không đánh giá được',[1,2,3,4,'NT']),
Q('V · Lời nói','Không đáp ứng|Phát âm thanh|Nói từ rời rạc|Lú lẫn|Định hướng đúng|Không đánh giá được',[1,2,3,4,5,'NT']),
Q('M · Vận động','Không đáp ứng|Duỗi bất thường|Gấp bất thường|Gấp bình thường, rút chi|Định vị kích thích|Làm theo lệnh|Không đánh giá được',[1,2,3,4,5,6,'NT'])],15)
const limb='Giữ đủ thời gian|Trôi xuống, chưa chạm giường|Có chống trọng lực nhưng rơi xuống giường|Không chống được trọng lực|Không cử động|Cắt cụt hoặc hàn khớp'
add('nih','NIHSS','Thiếu hụt thần kinh · 0–42 điểm','Dành cho người được đào tạo, dùng cùng phiếu và bộ tranh chuẩn NINDS. Chấm theo thứ tự, dựa trên thực hiện thực tế. UN chỉ dùng đúng ngoại lệ của từng mục và cần ghi lý do.',0,[
Q('1a · Mức tỉnh táo','Tỉnh|Cần kích thích nhẹ|Cần kích thích lặp lại hoặc mạnh|Chỉ phản xạ hoặc không đáp ứng'),
Q('1b · Tháng hiện tại và tuổi','Đúng cả hai|Đúng một|Sai cả hai'),
Q('1c · Mở/nhắm mắt, nắm/thả tay không liệt','Đúng cả hai|Đúng một|Không làm đúng'),
Q('2 · Liếc mắt ngang','Bình thường|Liệt một phần|Lệch cố định hoặc liệt hoàn toàn'),
Q('3 · Thị trường','Không mất|Bán manh một phần|Bán manh hoàn toàn|Mất hai bên, kể cả mù vỏ não'),
Q('4 · Vận động mặt','Đối xứng|Yếu nhẹ|Liệt chủ yếu nửa mặt dưới|Liệt hoàn toàn một hoặc hai bên'),
...['5a · Tay trái','5b · Tay phải','6a · Chân trái','6b · Chân phải'].map((x,i)=>Q(x+(i<2?' · 90° ngồi hoặc 45° nằm, 10 giây':' · nằm ngửa 30°, 5 giây'),limb,[0,1,2,3,4,'UN'])),
Q('7 · Thất điều chi vượt mức yếu cơ','Không có, kể cả liệt hoặc không hiểu lệnh|Một chi|Hai chi|Cắt cụt hoặc hàn khớp',[0,1,2,'UN']),
Q('8 · Cảm giác do đột quỵ','Bình thường|Giảm nhẹ đến vừa|Mất nặng hoặc hoàn toàn'),
Q('9 · Ngôn ngữ','Không thất ngôn|Nhẹ đến vừa|Nặng|Không có lời nói hữu dụng và không hiểu lời'),
Q('10 · Nói khó','Phát âm bình thường|Nhẹ đến vừa, còn hiểu được|Nói không thể hiểu được hoặc không phát âm|Đặt nội khí quản hoặc cản trở cơ học',[0,1,2,'UN']),
Q('11 · Triệt tiêu / bỏ quên','Không có|Một phương thức cảm giác|Nặng hoặc nhiều phương thức')],42)
category='02 · Chức năng vận động'
const paired=(list,s,k)=>list.flatMap(x=>['trái','phải'].map(y=>Q(x+' · '+y,s,k)))
add('mrc','MRC · Sức cơ','So sánh hai bên · 0–5','Đánh giá riêng từng động tác. Nếu chưa hiểu lệnh hoặc không thể thử tin cậy, chọn NT và nêu lý do. Không cộng các nhóm cơ này thành điểm toàn thân.',6,paired(['Dạng vai','Gấp khuỷu','Duỗi cổ tay','Duỗi ngón tay','Gấp háng','Duỗi gối','Gấp mu chân'],'Không co cơ|Thấy hoặc sờ thấy co cơ nhưng khớp không cử động|Vận động khi loại trọng lực|Thắng trọng lực|Thắng trọng lực và sức cản nhưng yếu hơn bình thường|Sức cơ bình thường|Không thử được',[0,1,2,3,4,5,'NT']),0,true)
add('mas','Ashworth cải biên · MAS','Sức cản khi vận động thụ động','Ghi từng nhóm cơ và tư thế thử. Mức 1+ là một bậc riêng. Không cộng điểm hai bên.',5,paired(['Gấp khuỷu','Gấp cổ tay','Gấp ngón tay','Khép háng','Duỗi gối','Gấp gan chân'],'Không tăng|Khựng rồi nhả hoặc cản nhẹ cuối tầm|Khựng, sau đó cản nhẹ trong phần còn lại (dưới nửa tầm vận động)|Tăng rõ phần lớn tầm, còn dễ di chuyển|Tăng nhiều, khó di chuyển|Cứng ở tư thế gấp hoặc duỗi|Không thử được',[0,1,'1+',2,3,4,'NT']),0,true)
add('tct','TCT','Kiểm soát thân mình · 0–100','Đánh giá trên giường có người bảo vệ. Chấm theo kiểu thực hiện và nhu cầu trợ giúp.',9,['Lăn sang bên yếu','Lăn sang bên khỏe','Giữ thăng bằng ngồi 30 giây','Từ nằm lên ngồi'].map((x,i)=>Q(x,i===2?'Không giữ đủ 30 giây|Phải chống tay|Ngồi bình thường không chống tay':'Cần người trợ giúp|Tự làm với động tác bù trừ|Thực hiện bình thường',[0,12,25])),100,true)
const leg='Không làm được|Vài giây|Trên 5 giây|Trên 10 giây'
add('pass','PASS','Kiểm soát tư thế · 0–36','Chỉ thực hiện khi an toàn và có người bảo vệ. Đối chiếu phiếu gốc, chọn mức thấp nhất phù hợp. Nếu chưa thử, để trống hoặc trì hoãn.',8,[
Q('1 · Ngồi không tựa, chân đặt trên sàn','Không ngồi được|Cần đỡ nhẹ|Tự ngồi trên 10 giây|Tự ngồi 5 phút'),
Q('2 · Đứng có hỗ trợ','Không đứng được|Hai người đỡ nhiều|Một người đỡ vừa|Chỉ vịn một tay'),
Q('3 · Đứng không vịn','Không làm được|10 giây hoặc dồn hẳn một chân|1 phút hoặc hơi lệch|Trên 1 phút và cử động tay ngang vai'),
Q('4 · Đứng trên chân không liệt',leg),Q('5 · Đứng trên chân liệt',leg),
...['Nằm ngửa sang nghiêng bên liệt','Nằm ngửa sang nghiêng bên không liệt','Nằm ngửa lên ngồi mép giường','Ngồi mép giường về nằm ngửa','Ngồi lên đứng','Đứng xuống ngồi','Đứng nhặt bút dưới sàn'].map((x,i)=>Q((i+6)+' · '+x,'Không làm được|Trợ giúp nhiều|Trợ giúp ít|Tự làm'))],36,true)
add('fac','FAC','Khả năng đi lại · 0–5','Phân loại theo mức hỗ trợ của người khác khi đi. Ghi dụng cụ và bề mặt trong ghi chú.',4,[Q('Mức đi lại thực tế','Không đi được, chỉ đi trong thanh song song hoặc cần ít nhất hai người|Một người đỡ liên tục, chịu bớt trọng lượng|Một người chạm nhẹ liên tục hoặc từng lúc để giữ thăng bằng hoặc phối hợp|Chỉ cần giám sát hoặc nhắc lời|Tự đi mặt phẳng, cần giúp hoặc giám sát khi đi bậc, dốc hoặc đường không bằng phẳng|Tự đi mọi địa hình và cầu thang')],5,true)
category='03 · Sinh hoạt & kế hoạch'
const B=(x,s)=>Q(x,s,[0,5,10,15])
add('bi','Barthel Index','Sinh hoạt hằng ngày · 0–100','Hỏi mức thực hiện thực tế, thường trong 24–48 giờ qua. Có thể hỏi người chăm sóc. Cần giám sát thì chưa độc lập. Có thể dùng dụng cụ hỗ trợ. Không yêu cầu thử ăn hoặc đi cầu thang để hoàn tất phiếu.',2,[
B('Ăn uống','Phụ thuộc|Cần giúp cắt thức ăn hoặc chế độ điều chỉnh|Độc lập'),
B('Tắm','Cần giúp|Tự tắm'),B('Vệ sinh cá nhân','Cần giúp|Tự chăm sóc khi có sẵn dụng cụ'),
B('Mặc quần áo','Phụ thuộc|Tự làm khoảng một nửa|Độc lập cả cúc và khóa'),
B('Đại tiện','Không tự chủ hoặc cần thụt tháo|Đôi khi không tự chủ|Tự chủ'),
B('Tiểu tiện','Không tự chủ hoặc không tự quản lý ống thông|Đôi khi không tự chủ|Tự chủ'),
B('Dùng nhà vệ sinh','Phụ thuộc|Tự làm một phần|Tự làm cả chỉnh đồ và vệ sinh'),
B('Chuyển giường – ghế và trở lại','Không làm được, mất thăng bằng ngồi|Ngồi được nhưng cần giúp nhiều|Cần giúp nhẹ hoặc nhắc|Độc lập'),
B('Di chuyển mặt phẳng · mốc 50 yard (≈ 46 m)','Bất động hoặc dưới mốc|Tự điều khiển xe lăn trên 50 yard, kể cả rẽ|Đi trên 50 yard với một người hỗ trợ|Tự đi trên 50 yard, có thể dùng dụng cụ'),
B('Lên xuống cầu thang','Không thể|Cần giúp hoặc nhắc|Độc lập')],100)
add('mrs','Rankin sửa đổi · mRS','Mức khuyết tật · 0–6','Chọn một mức cho thời điểm đang đánh giá. Ghi mức trước đột quỵ trong ghi chú nếu biết. Điểm cao hơn thể hiện kết cục nặng hơn.',3,[Q('Tình trạng toàn thể','Không triệu chứng|Còn triệu chứng, vẫn làm mọi việc thường lệ|Không làm hết việc cũ nhưng tự lo được|Cần giúp một số việc, đi không cần người đỡ|Cần người giúp đi và chăm sóc cá nhân|Nằm liệt giường, không tự chủ, cần chăm sóc liên tục|Đã tử vong')],6)
add('plan','Tổng kết PHCN','Vấn đề ưu tiên & mục tiêu','Thống nhất với người bệnh, gia đình và nhóm điều trị. Ghi rõ hoạt động, mức hỗ trợ và thời hạn đánh giá lại.',7,['Khiếm khuyết chính và nguy cơ','Hạn chế sinh hoạt, tham gia và môi trường sống','Mục tiêu người bệnh / gia đình','Mục tiêu cụ thể, mức hỗ trợ và thời hạn','Kế hoạch đã thống nhất, người phụ trách','Ngày hẹn và tiêu chí đánh giá lại'].map(T))
const statuses={todo:'Chưa đánh giá',draft:'Bản nháp',done:'Đã đánh giá',defer:'Trì hoãn',na:'Không áp dụng'}
const KEY='phcn.stroke.v1', fields=[...document.querySelectorAll('.patient input,.patient select')], blank=()=>({version:KEY,p:{patientDate:new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,16)},rs:{}})
let state=blank(),active='bed'
const rec=id=>state.rs[id]??={status:'todo',v:[],note:'',why:''},current=()=>defs.find(d=>d.id===active)
const skipped=r=>['defer','na'].includes(r.status),blocked=d=>d.motion&&state.p.acute
const extraURLs=["https://www.stroke.org/-/media/files/affiliates/gra/gra-qsi/2019-scbc-presentations/5--assessing-stroke--scores--scales.pdf?hash=6ec3ae1d0e0b35f4572b2862361c8dc07c949330&la=en","https://pmc.ncbi.nlm.nih.gov/articles/PMC13708209/","https://www.stroke.org/-/media/files/professional/quality-improvement/get-with-the-guidelines/get-with-the-guidelines-stroke/followup-formcstk--30-dayfeb2020.pdf?hash=638B9E8F297C0D117225A2132198F48516A956C2&la=en","https://www.strokebestpractices.ca/en/recommendations/acute-stroke-management/emergency-department-evaluation-and-management/","https://www.heart.org/-/media/Data-Import/downloadables/5/2/3/NIH-Stroke-Scale-UCM_490144.pdf?rev=c72312713d574cf494fc406be288c3f6"]
const sources=['NINDS · NIHSS','Glasgow · quy tắc NT','Barthel · phiếu 100 điểm','StrokEngine · mRS 0–5','FAC · tiêu chí 0–5','Bohannon & Smith · MAS','MRC · UKRI','Canadian Stroke Best Practices · chăm sóc nội viện','PASS · phiếu 12 mục','RehabMeasures · TCT']
function refs(d){
 const a=[[sources[d.src],urls[d.src]]]
 if(d.id==='nih')a.push(['AHA · hướng dẫn từng mục',extraURLs[4]],['AHA · phân mức tham khảo, slide 19',extraURLs[0]])
 if(d.id==='gcs')a.push(['Glasgow · phiếu tiếng Việt','https://www.glasgowcomascale.org/downloads/GCS-Assessment-Aid-Vietnamese.pdf'])
 if(d.id==='bi')a.push(['Phân mức phụ thuộc theo Shah và cộng sự',extraURLs[1]])
 if(d.id==='mrs')a.push(['AHA · mRS gồm kết cục 6',extraURLs[2]])
 if(d.id==='safe')a.push(['Khuyến cáo sàng lọc nuốt',extraURLs[3]])
 if(d.id==='mrc')a.push(['© Crown Copyright. Used with the permission of the Medical Research Council. Tóm lược tiếng Việt, bổ sung NT.','https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/'])
 return a
}
const guides={
 nih:'Mốc tham khảo của AHA • 0 không ghi nhận thiếu hụt trên NIHSS, 1–4 nhẹ, 5–15 trung bình, 16–20 trung bình đến nặng, 21–42 nặng. Không dùng riêng điểm số để quyết định điều trị.',
 bi:'Phân nhóm tham khảo theo Shah và cộng sự • 0–20 phụ thuộc hoàn toàn, 21–60 phụ thuộc nặng, 61–90 phụ thuộc vừa, 91–99 phụ thuộc nhẹ, 100 độc lập trong 10 hoạt động. Phiếu này chấm theo bước 5 điểm.',
 gcs:'E1–4, V1–5, M1–6. Mỗi thành phần được mô tả riêng. Các ngưỡng phân độ chấn thương sọ não không được áp dụng ở đây.',
 tct:'Bốn mục, mỗi mục 0, 12 hoặc 25 điểm. Tổng cao hơn phản ánh kiểm soát thân mình tốt hơn trong bốn nhiệm vụ.',
 pass:'Duy trì tư thế 0–15, thay đổi tư thế 0–21. Điểm cao hơn phản ánh kiểm soát tư thế tốt hơn. Xem từng nhiệm vụ để biết mức hỗ trợ.',
 mas:'Đây là các bậc xếp hạng. 1+ nằm giữa 1 và 2. Sức cản khi khám thụ động còn có thể chịu ảnh hưởng của hạn chế khớp và mô mềm.',
 mrc:'Mỗi động tác chấm riêng 0–5. NT là ký hiệu bổ sung khi không thể thử. Danh sách này không dùng để tính MRC Sum Score.',
 fac:'Mức cao hơn tương ứng với ít phụ thuộc người khác hơn. FAC không xác định độc lập mức an toàn khi tập đi.',
 mrs:'Chọn một mức duy nhất theo toàn bộ chức năng tại thời điểm ghi nhận. Mức 6 chỉ dùng khi đã xác nhận tử vong.'
}
const helpNIH=[
 'Chọn một mức ngay cả khi có rào cản giao tiếp. Mức 3 chỉ khi không có vận động ngoài phản xạ hoặc tư thế bất thường.',
 'Hỏi tháng và tuổi, chỉ tính lần đáp đầu, không gợi ý. Không nói được do nội khí quản, chấn thương miệng, nói khó nặng hoặc bất đồng ngôn ngữ được 1. Không hiểu do thất ngôn hoặc sững sờ được 2.',
 'Nếu không đáp ứng, làm mẫu. Chấp nhận nỗ lực rõ dù yếu cơ làm động tác không trọn vẹn. Thay bằng lệnh đơn khác nếu không dùng được tay.',
 'Chỉ xét liếc ngang. Lệch mắt có thể khắc phục được tính 1.',
 'Kiểm tra cả góc phần tư trên và dưới. Nếu chỉ còn một mắt, đánh giá mắt còn lại.',
 'Quan sát nhăn trán, nhắm chặt mắt và cười hoặc nhe răng.',
 ...Array(2).fill('Khám bên không liệt trước. UN chỉ khi cắt cụt chi hoặc hàn khớp vai.'),
 ...Array(2).fill('Khám lần lượt từng chân ở tư thế nằm ngửa. UN chỉ khi cắt cụt chi hoặc hàn khớp háng.'),
 'Đối chiếu ngón tay–mũi và gót–cẳng chân hai bên. Không hiểu lệnh hoặc liệt khiến không thể biểu hiện thất điều được chấm 0. UN chỉ khi cắt cụt hoặc hàn khớp.',
 'Chỉ tính mất cảm giác do đột quỵ. Hôn mê với 1a = 3 thì mục 8 bằng 2.',
 'Dùng tranh, gọi tên và đọc theo bộ chuẩn. Nếu đặt nội khí quản có thể yêu cầu viết. Hôn mê với 1a = 3 thì mục 9 bằng 3.',
 'Đánh giá độ rõ phát âm, tách biệt với hiểu và diễn đạt ngôn ngữ. UN chỉ khi có trở ngại cơ học.',
 'Xem xét triệt tiêu khi kích thích đồng thời hai bên và dấu hiệu bỏ quên. Thất ngôn đơn thuần không đủ để kết luận bỏ quên.'
]
function band(id,t){
 if(id==='nih')return !t?'NIHSS không ghi nhận thiếu hụt. Điểm 0 không loại trừ đột quỵ.':'Thiếu hụt thần kinh '+(t<=4?'nhẹ':t<=15?'trung bình':t<=20?'trung bình đến nặng':'nặng')+' theo nhóm điểm NIHSS tham khảo.'
 if(id==='bi')return t===100?'Độc lập trong 10 hoạt động của Barthel.':'Phụ thuộc '+(t<=20?'hoàn toàn':t<=60?'nặng':t<=90?'vừa':'nhẹ')+' trong sinh hoạt theo phân nhóm Barthel tham khảo.'
}
function interpret(d,v,t,nt){
 const name=i=>d.fs[i].label.split(' · ')[0], desc=i=>d.fs[i].ops.find(([k])=>k===v[i])[1]
 const list=(fn,fmt=name)=>v.map((x,i)=>fn(x,i)?fmt(i):'').filter(Boolean).join(', ')
 const line=(prefix,str)=>str?prefix+' — '+str+'.':''
 switch(d.id){
 case 'gcs':return [nt?'Có thành phần không thể kiểm tra. Không quy đổi NT thành 1.':t===15?'Đạt điểm tối đa ở cả ba đáp ứng.':'Đáp ứng dưới mức tối đa. So sánh từng thành phần với lần khám trước.',v.map((x,i)=>'EVM'[i]+x+' · '+desc(i)).join('  |  ')]
 case 'nih':return [nt?'Có mục UN. Phiếu này không tính tổng hay xếp mức khi thiếu điểm số.':band('nih',t),line('Mục có điểm trên 0',list(x=>+x>0,i=>name(i)+' ('+v[i]+')')),line('Không kiểm tra được',list(x=>x==='UN'))]
 case 'bi':return [band('bi',t),line('Các mục chưa đạt tối đa',list((x,i)=>x!==d.fs[i].ops.at(-1)[0]))]
 case 'mrs':return [['Không triệu chứng','Có triệu chứng, không hạn chế đáng kể','Khuyết tật nhẹ','Khuyết tật trung bình','Khuyết tật trung bình đến nặng','Khuyết tật nặng','Kết cục tử vong'][t]+'.',desc(0)]
 case 'fac':return [['Đi lại chưa có chức năng','Phụ thuộc hỗ trợ thể lực liên tục','Cần hỗ trợ tiếp xúc nhẹ','Cần giám sát','Độc lập trên mặt phẳng','Độc lập trên các địa hình'][t]+'.',desc(0)]
 case 'tct':return [t===100?'Thực hiện bình thường cả bốn nhiệm vụ.':'Kiểm soát thân mình còn hạn chế ở các nhiệm vụ sau.',line('Chưa tự thực hiện được',list(x=>x==='0')),line('Tự làm có bù trừ hoặc cần chống tay',list(x=>x==='12'))]
 case 'pass':{
 const a=v.slice(0,5).reduce((s,x)=>s+Number(x),0)
 return ['Duy trì tư thế '+a+'/15 · Thay đổi tư thế '+(t-a)+'/21.',t===36?'Đạt mức tối đa ở cả 12 mục.':line('Tư thế chưa đạt mức tối đa',list((x,i)=>i<5&&x!=='3',i=>d.fs[i].label.split(' · ')[1])),...['Chưa thực hiện được','Cần trợ giúp nhiều','Cần trợ giúp ít'].map((s,j)=>line(s,list((x,i)=>i>=5&&+x===j,i=>d.fs[i].label.split(' · ')[1])))]
 }
 case 'mrc':case 'mas':return ['Trái','Phải'].map((side,j)=>{
 const values=v.filter((_,i)=>i%2===j),groups=[...new Set(values)].sort((a,b)=>['0','1','1+','2','3','4','5','NT'].indexOf(a)-['0','1','1+','2','3','4','5','NT'].indexOf(b))
 return side+' — '+groups.map(g=>g+' ('+desc(v.indexOf(g))+') · '+list((x,i)=>i%2===j&&x===g)).join('. ')+'.'
 })
 case 'safe':return ['Kết quả sàng lọc nuốt đã nhập — '+v[5]+'.',v[5]==='Đạt theo phiếu chuyên môn'?'Đối chiếu chỉ định ăn uống hiện hành.':'Chưa có kết quả đạt. Báo nhóm điều trị và không tự cho ăn, uống hoặc dùng thuốc qua miệng.','Sinh hiệu được ghi nhận nguyên văn, chưa được phân loại tự động.']
 case 'bed':return ['Nguồn tin — '+v[0]+'.','Nhìn theo — '+v[3]+'. Thực hiện lệnh — '+v[4]+'.','Cần đối chiếu khả năng nghe, nhìn và hiểu lời khi nhận định.']
 default:return ['Đã ghi nhận kế hoạch. Cần người phụ trách kiểm tra mục tiêu và thời hạn.']
 }
}

function calc(d,r){
 const v=d.fs.map((f,i)=>r.v[i]?.trim()||''),n=v.filter(Boolean).length,nt=v.some((x,i)=>d.fs[i].ops&&['NT','UN'].includes(x)),parts=d.id==='gcs'?['E','V','M'].map((x,i)=>x+(v[i]||'–')).join(' · '):''
 const missing=d.fs.filter((f,i)=>!v[i]).map(f=>f.label)
 let error=n<v.length?'Còn '+(v.length-n)+' mục chưa nhập'+(missing.length<=3?' — '+missing.join(', '):''):nt&&!r.note.trim()?'Cần ghi lý do NT / UN':''
 if(d.id==='nih'&&v[0]==='3'){
  let req=[[10,'0'],[11,'2'],[12,'3']].filter(([i,x])=>v[i]&&v[i]!==x&&!(i===10&&v[i]==='UN'))
  if(req.length)error='Khi 1a = 3, kiểm tra lại '+req.map(([i,x])=>'mục '+(i-3)+' = '+x).join(', ')+'.'
 }
 const total=d.max&&!nt?v.reduce((a,b)=>a+Number(b),0):0
 const full=n===v.length
 let result=!full?'Chưa đủ dữ liệu':nt?'Không tính tổng':error?'Cần kiểm tra câu trả lời':d.max?total+' / '+d.max:'Đã ghi đủ '+n+' mục'
 if(parts)result=parts+'  •  '+result
 if(['mrc','mas'].includes(d.id))result=n+'/'+v.length+' mục · xem riêng từng bên'
 const lines=full&&(!error||error==='Cần ghi lý do NT / UN')?interpret(d,v,total,nt).filter(Boolean):[]
 return {error,result,n,lines}
}
function effective(d,r){return r.status==='done'&&(calc(d,r).error||blocked(d))?'draft':r.status}
function persist(){
 try{localStorage.setItem(KEY,JSON.stringify(state));$('storageStatus').textContent='Đã lưu cục bộ'}catch{$('storageStatus').textContent='Không lưu được. Hãy sao lưu JSON.'}
 document.querySelector('.local-tag').textContent=$('storageStatus').textContent
}
function refresh(){
 persist();renderNav()
 const d=current(),r=rec(active),s=effective(d,r),a=calc(d,r)
 $('badge').className='status '+s;$('badge').textContent=statuses[s]
 $('score').textContent=skipped(r)?statuses[s]:a.result
 $('assessment').innerHTML=skipped(r)?'':a.lines.map(line=>'<p>'+esc(line)+'</p>').join('')
 $('assessment').parentNode.classList.toggle('ready',!skipped(r)&&!a.error&&!blocked(d))
 $('info').textContent=''
 $('miniResult').textContent=skipped(r)?statuses[s]:a.lines.length&&!a.error?d.title+' · '+a.result+' — '+(['mas','mrc'].includes(d.id)?'Xem nhận xét từng bên ↓':a.lines[0]):a.error||a.result
 $('miniResult').hidden=skipped(r)||!a.lines.length||!!a.error||!guides[d.id]
 $('miniResult').title='Xem nhận xét đầy đủ'
 $('miniResult').onclick=()=>$('score').parentNode.scrollIntoView({block:'center'})

 $('info').textContent=skipped(r)?r.why:blocked(d)?'Đang tạm hoãn vận động':a.error|| (s==='done'?'Đã xác nhận phiếu': 'Đã nhập đủ. Nhận xét tự động đang ở dạng nháp, cần người khám xác nhận.')
 $('save').disabled=!!(a.error||blocked(d))
 $('count').textContent=a.n+' / '+d.fs.length+' mục'
 $('safety').classList.toggle('active',!!state.p.acute)
}
function renderDetail(){
 const d=current(),r=rec(active)
 $('detail').innerHTML=`<div class="detail-topline"><b class="form-section-label">${d.category}</b><span id="badge"></span></div>
 <div class="detail-title-row"><div><h2>${d.title}</h2><p class="detail-subtitle">${d.sub}</p></div><b id="count"></b></div>
 ${state.p.silent?'<div class="hint special">Gọi tên, dùng một lệnh ngắn mỗi lần và chờ đáp ứng. Ghi ánh mắt, cử chỉ, phản ứng tự phát và thông tin người nhà. Không suy ra hôn mê hay sức cơ 0 từ việc không nói.</div>':''}
 ${blocked(d)?'<div class="hint special">Tạm hoãn thử vận động. Chỉ ghi nhận dữ liệu có sẵn.</div>':''}
 <div class="hint"><span class="hint-icon">i</span><div>${d.hint} </div></div><details class="refs"><summary>Cách đọc kết quả và tài liệu đối chiếu</summary><div><p>${guides[d.id]||'Phiếu ghi chép tự soạn, không có điểm tổng. Tài liệu dưới đây cung cấp bối cảnh chăm sóc đột quỵ.'}</p>${refs(d).map(([name,url])=>`<a target="_blank" rel="noreferrer" href="${esc(url)}">${esc(name)} ↗</a>`).join('')}</div></details><div class="summarywrap"><button id="miniResult" hidden></button></div>
 <div class="fields">${d.fs.map((f,i)=>f.ops?`<fieldset class="choice-field ${['mrc','mas'].includes(d.id)?'':'wide'}"><legend>${f.label}</legend>${d.id==='nih'?`<div class="tips">${helpNIH[i]}</div>`:''}<div class="choice-grid">${f.ops.map(([k,x])=>`<button type="button" data-i="${i}" data-k="${esc(k)}" aria-pressed="${r.v[i]===k}" class="choice-option ${r.v[i]===k?'selected':''}">${k===x?'':`<b>${k}</b>`}<span>${x}</span></button>`).join('')}</div></fieldset>`:`<label class="standard-field wide">${f.label}<textarea rows="2" data-t="${i}">${esc(r.v[i])}</textarea></label>`).join('')}</div>
 <div class="result"><small>KẾT QUẢ PHIẾU</small><strong id="score"></strong><div id="assessment" aria-live="polite"></div><span id="info"></span></div>
 <label class="note-field">Ghi chú lâm sàng / lý do không thể đánh giá<textarea id="note">${esc(r.note)}</textarea></label>
 <div class="actions"><button class="primary" id="save">✓ Xác nhận phiếu</button><button id="word">↓ Word phiếu này</button><button id="defer">Trì hoãn</button><button id="na">Không áp dụng</button><button class="quiet" id="clear">Xóa phiếu</button></div>
 <div class="actions"><button id="back">↑ Danh mục</button><button id="next">Phiếu tiếp theo →</button></div>
 <div class="sources">Chọn lại đáp án để bỏ chọn. Kết quả hiện ngay khi điền đủ. Bản nháp lưu tự động. Chỉ hoàn thành các phiếu phù hợp với người bệnh. Bản tóm tắt tiếng Việt phục vụ học tập, cần đối chiếu quy trình chuẩn của cơ sở.</div>`
 function edit(){r.status='draft';r.why='';refresh()}
 document.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{
 let {i,k}=b.dataset;r.v[i]=r.v[i]===k?'':k
 b.parentNode.querySelectorAll('button').forEach(el=>{let on=el.dataset.k===r.v[i];el.classList.toggle('selected',on);el.setAttribute('aria-pressed',on)})
 edit()})
 document.querySelectorAll('[data-t]').forEach(t=>t.oninput=()=>{r.v[t.dataset.t]=t.value;edit()})
 $('note').oninput=e=>{r.note=e.target.value;edit()}
 $('save').onclick=()=>{r.status='done';refresh()}
 for(let k of ['defer','na'])$(k).onclick=()=>{let why=prompt('Nhập lý do '+statuses[k].toLowerCase(),r.why);if(why?.trim()){r.status=k;r.why=why.trim();refresh()}}
 $('clear').onclick=()=>{if(confirm('Xóa toàn bộ nội dung phiếu này?')){delete state.rs[active];renderDetail()}}
 $('word').onclick=()=>report([d])
 $('back').onclick=()=>document.querySelector('.sidebar').scrollIntoView()
 $('next').onclick=()=>{active=defs[(defs.indexOf(d)+1)%defs.length].id;renderDetail();$('detail').scrollIntoView()}
 refresh()
}
function report(list){
 let patient={}
 for(let e of fields)patient[e.parentNode.querySelector('strong')?.textContent||e.parentNode.firstChild.textContent]=e.type==='checkbox'?(e.checked?'Có':'Chưa đánh dấu'):e.type==='datetime-local'?formatDateTimeForDocx(e.value):e.value||'Chưa nhập'
 downloadDocx({filename:'PHCN_NMN_'+safePatientCode(state.p.patientCode)+'_'+dateTag(state.p.patientDate)+'_'+(list.length===1?active:'Tong_hop'),patient,sections:list.map(d=>{
 let r=rec(d.id),s=effective(d,r),a=calc(d,r)
 return {title:d.title+' – '+d.sub,status:statuses[s],result:skipped(r)?r.why:s==='todo'?'Chưa đánh giá':(s==='draft'?'Chưa xác nhận. ':'')+[a.result,...a.lines,a.error,blocked(d)?'Tạm hoãn vận động.':''].filter(Boolean).join('  '),rows:skipped(r)?[]:d.fs.map((f,i)=>{let x=r.v[i],op=f.ops?.find(y=>y[0]===x);return [f.label,op&&op[0]!==op[1]?op.join(' – '):x||'Chưa nhập']}),note:r.note,source:refs(d).map(([label,url])=>label+' — '+url).join(' | ')}
 })})
}
function validate(x){
 if(x?.version!==KEY||!x.p||!x.rs||Array.isArray(x.rs)||typeof x.rs!=='object'||typeof x.p!=='object'||Array.isArray(x.p))throw Error()
 for(let [k,v] of Object.entries(x.p)){let f=fields.find(e=>e.id===k);if(!f||typeof v!==(f.type==='checkbox'?'boolean':'string'))throw Error();if(f.type!=='checkbox'){let clone=f.cloneNode(true);clone.value=v;if(clone.value!==v)throw Error()}}
 for(let [id,r] of Object.entries(x.rs)){
 const d=defs.find(d=>d.id===id)
 if(!d||!Object.keys(statuses).includes(r.status)||typeof r.note!=='string'||typeof r.why!=='string'||skipped(r)&&!r.why.trim()||!Array.isArray(r.v)||r.v.length>d.fs.length)throw Error()
 r.v.forEach((v,i)=>{if(v!=null&&(typeof v!=='string'||v&&d.fs[i].ops&&!d.fs[i].ops.some(a=>a[0]===v)))throw Error()})
 }
 return x
}
function loadForm(){
 for(let f of fields){if(f.type==='checkbox')f.checked=!!state.p[f.id];else f.value=state.p[f.id]||''}
 active='bed';$('filter').value='all';$('search').value='';renderDetail()
}
for(let f of fields)f.oninput=()=>{state.p[f.id]=f.type==='checkbox'?f.checked:f.value;if(f.type==='checkbox')renderDetail();else persist()}
$('search').oninput=renderNav;$('filter').onchange=renderNav
$('reset').onclick=()=>{if(confirm('Hồ sơ hiện tại sẽ bị xóa khỏi trình duyệt. Đã sao lưu và muốn tiếp tục?')){state=blank();loadForm()}}
$('exportAll').onclick=()=>report(defs)
$('exportBackup').onclick=()=>{let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(state)],{type:'application/json'}));a.download='PHCN_NMN_'+dateTag(state.p.patientDate)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}
$('importBackupBtn').onclick=()=>$('importBackupFile').click()
$('importBackupFile').onchange=async e=>{let f=e.target.files[0];e.target.value='';if(!f)return;try{let x=validate(JSON.parse(await f.text()));if(confirm('Thay hồ sơ hiện tại bằng bản sao lưu này?')){state=x;loadForm()}}catch{alert('Tệp không hợp lệ hoặc khác phiên bản. Hãy chọn JSON của PHCN Nhồi máu não.')}}
try{let saved=localStorage.getItem(KEY);if(saved)state=validate(JSON.parse(saved))}catch{alert('Không đọc được dữ liệu cũ. Kiểm tra bản sao lưu JSON.')}
loadForm()
