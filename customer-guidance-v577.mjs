import {enableVisualGuide} from './photo-visuals-v577.mjs?v=work942-20261231';
// Public, static preparation guidance. It never reads the actual images.
const COMMON=['수리할 곳 전체와 주변 위치가 함께 보이는 사진','고장이나 물 샘이 있는 부분을 가까이 찍은 사진','반대쪽 각도 또는 제품 모델명이 보이는 사진'];
const sheets=Object.freeze({
 '수전·배관':['수전, 싱크대 또는 배관의 전체 위치','물이 새는 연결부나 문제가 있는 부분','안전하게 보이는 범위에서 싱크대 아래 배관 또는 반대쪽 각도'],
 '욕실·변기':['변기, 세면대 또는 욕실 설비 전체','누수, 금이 간 곳 또는 불편한 부분','물이 고이는 위치나 보이는 연결부'],
 '전기·조명':['멀리서 안전하게 찍은 조명이나 스위치 전체','깨짐이나 변색이 겉으로 보이는 부분','전원을 켜거나 분해하지 않은 상태에서 주변 위치'],
 '문·창호':['문이나 창문과 틀이 함께 보이는 전체','손잡이·경첩·틈새 등 문제가 있는 부분','안전하게 보이는 반대쪽 각도나 제품 표시'],
 '가구·설치':['설치하거나 수리할 가구 전체','파손·흔들림이 있는 연결부','설치 공간과 주변 간섭이 보이는 사진'],
 '실리콘·방수':['욕실, 창가 또는 싱크대의 전체 위치','갈라지거나 물이 새는 이음부','물자국이 퍼지는 주변 또는 반대 각도'],
 '세탁기 연결':['세탁기와 설치 위치 전체','급수 호스·수전 등 겉으로 보이는 연결부','배수 호스나 바닥 위치가 보이는 사진'],
 '배관 점검':['확인할 시설과 배관 위치 전체','누수나 물자국이 있는 지점','다른 각도에서 연결부와 주변이 보이는 사진']
});
// WORK942: visible public catalog categories, not the narrower legacy backend
// category map. Text and framing diagrams are guidance only, not new photographs.
const catalogSheets=Object.freeze({
 faucet:['수전·배관','수전·배관',sheets['수전·배관']],
 bath:['욕실·변기','욕실·변기',sheets['욕실·변기']],
 lighting:['전기·조명','전기·조명',sheets['전기·조명']],
 doors:['문·창호','문·창호',sheets['문·창호']],
 furniture:['가구·설치','가구·설치',sheets['가구·설치']],
 seal:['실리콘·방수','실리콘·방수',sheets['실리콘·방수']],
 washer:['세탁기 연결','세탁기 연결',sheets['세탁기 연결']],
 drain:['배수·누수 점검','배관 점검',sheets['배관 점검']],
 kitchen:['주방·싱크대','기본',['주방 설비와 수리할 위치 전체','싱크대 또는 후드 등 문제 부위','안전하게 보이는 연결부 또는 모델 표시']],
 entry:['현관·도어락·초인종','기본',['현관문과 관련 설비의 전체 위치','손상되거나 작동하지 않는 부분','제품 모델 표시 또는 안전한 다른 각도']],
 screen:['방충망·베란다','기본',['방충망이나 베란다 전체 위치','찢어지거나 불편한 부분','안전한 위치에서 틀이나 연결부']],
 wall:['벽·천장·도배','기본',['벽 또는 천장의 문제 위치 전체','들뜸·갈라짐·얼룩 등 고장 부분','주변 범위를 보여 주는 다른 각도']],
 floor:['바닥·타일','기본',['수리할 바닥과 주변 전체','파손이나 들뜸이 보이는 부분','주변 경계 및 다른 각도']],
 insulation:['곰팡이·결로·단열','기본',['문제 위치와 주변 공간 전체','곰팡이·물자국·결로가 보이는 부분','창 또는 벽 주변의 다른 각도']],
 heat:['보일러·난방·온수','기본',['보일러 또는 난방 조절기 전체와 설치 위치','겉면의 오류 표시나 문제가 보이는 부분','제품 모델명 또는 주변 설치 위치 (분해하지 마세요)']],
 air:['에어컨·환기','기본',['에어컨·환기설비의 전체 설치 위치','겉면 오류 표시 또는 문제가 보이는 부분','안전하게 보이는 모델명·주변 위치']],
 appliance:['가전·설비 설치 연결','기본',['가전이나 연결 설비 전체','겉으로 보이는 연결부 또는 문제 부분','제품 모델 표시와 설치 공간']],
 outdoor:['단독주택 외부·마당','기본',['외부 수리 위치와 주변 전체','안전한 위치에서 파손·고장 부위','다른 각도에서 작업 범위를 보여 주는 사진']],
 other:['안전·접근성·기타 생활수리','기본',COMMON]
});
const node=(d,t,s)=>{const e=d.createElement(t);if(s!==undefined)e.textContent=s;return e;};
export function mountPhotoGuide(anchor,{select=null,mode='guest',catalog=false}={}){
 const d=anchor.ownerDocument,guide=node(d,'details'),summary=node(d,'summary','수리별 사진 가이드'),heading=node(d,'p'),list=node(d,'ol');
 const suffix={
  guest:'사진은 글 문의를 등록한 뒤, 대상 문의에만 첨부할 수 있습니다. 지원되는 경우 최대 3장입니다.',
  member:'회원 문의는 현재 글로 접수됩니다. 사진은 준비만 하고 이 화면에 개인정보를 입력하지 마세요.',
  technician:'사진이 부족하면 작업 가능 여부 답변에서 다른 각도 사진을 요청할 수 있습니다. 이 안내는 사진 열람 권한을 부여하지 않습니다.',
  public:'먼저 글로 접수하고, 운영에서 사진 첨부 가능 여부를 확인하세요.'
 };
 guide.setAttribute('data-jsb-photo-guide','');guide.append(summary,heading,list,node(d,'p','얼굴·택배송장·신분증·집 주소는 가려 주세요. 전기설비를 분해하거나 위험한 곳에 올라가서 촬영하지 마세요.'),node(d,'p',suffix[mode]??suffix.public));
 function render(){
  const k=select?.value??'',custom=Object.prototype.hasOwnProperty.call(sheets,k);
  const selected=catalog&&Object.prototype.hasOwnProperty.call(catalogSheets,k)?catalogSheets[k]:null;
  const [label,kind,lines]=selected??[custom?k:'기본',custom?k:'기본',custom?sheets[k]:COMMON];
  heading.textContent=label+' 촬영 예시'+(kind==='기본'?' · 일반 촬영 구도 안내 (실제 설비 사진 아님)':'');
  list.replaceChildren();enableVisualGuide(list,d,kind,lines);
 }
 select?.addEventListener('change',render);select?.addEventListener('input',render);select?.form?.addEventListener('reset',()=>queueMicrotask(render));render();anchor.after(guide);return guide;
}

const snapshots=Object.freeze({
 guest:Object.freeze({submitted:[['문의 접수'],'글 문의를 접수했습니다. 이 상태만으로 기사 배정이나 방문 예약이 확정되지는 않습니다.']}),
 member:Object.freeze({
  submitted:[['문의 접수'],'검토 결과가 등록되면 이곳에서 확인할 수 있습니다.'],
  reviewed:[['문의 접수','문의 내용 검토'],'내용을 검토했습니다. 기사 배정이나 방문 예약을 뜻하지 않습니다.'],
  cancelled:[['문의 접수','문의 취소'],'이 문의는 종료됐습니다. 필요하면 새 문의를 등록하세요.']
 }),
 provider:Object.freeze({
  pending:[['기사 신청 접수','자격 확인 대기'],'신청이 접수됐습니다. 기사 활동이 시작된 것은 아닙니다.'],
  approved:[['기사 신청 접수','자격 승인'],'기사 활동과 고객 사진 열람은 별도 조건을 충족해야 합니다.'],
  rejected:[['기사 신청 접수','신청 반려'],'이 신청은 승인되지 않았습니다.'],
  revoked:[['기사 신청 접수','승인 철회'],'이 신청은 현재 승인 상태가 아닙니다.'],
  withdrawn:[['기사 신청 접수','철회 요청 접수'],'철회 요청 상태를 확인할 수 있습니다.']
 })
});
const accepts=Object.freeze({
 WAITING_FOR_TECHNICIAN:'기사 수락 대기',
 ACCEPTED:'기사 수락',
 DECLINED:'기사 수락 거절'
});
export function timelineState(audience,status,actualFeasibility=null){
 if(!Object.prototype.hasOwnProperty.call(snapshots,audience)||!Object.prototype.hasOwnProperty.call(snapshots[audience],status))return null;
 const entry=snapshots[audience][status],steps=[...entry[0]];let next=entry[1];
 if(audience==='guest'&&actualFeasibility?.active===true&&actualFeasibility.consented===true){
  if(Array.isArray(actualFeasibility.responses)&&actualFeasibility.responses.length>0)steps.push('기사 답변 등록');
  if(actualFeasibility.selected&&Object.prototype.hasOwnProperty.call(accepts,actualFeasibility.acceptance)){
   steps.push('고객이 기사 선택',accepts[actualFeasibility.acceptance]);
   next=actualFeasibility.acceptance==='ACCEPTED'?'기사 수락을 확인했습니다. 방문 예약이나 결제 확정은 아닙니다.':'선택한 기사의 상태입니다. 방문 예약은 확정되지 않았습니다.';
  }
 }
 return {steps,next};
}
export function mountInquiryTimeline(root,audience,status,actual=null){
 root.replaceChildren();const info=timelineState(audience,status,actual);if(!info)return false;
 const d=root.ownerDocument,l=node(d,'ol');
 for(const [i,name] of info.steps.entries()){
  const li=node(d,'li',name);if(i===info.steps.length-1)li.setAttribute('aria-current','step');l.append(li);
 }
 root.append(node(d,'h3','진행 상태'),l,node(d,'p',info.next));return true;
}
