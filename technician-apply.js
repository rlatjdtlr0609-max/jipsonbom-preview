'use strict';
document.getElementById('copy-code').addEventListener('click',async()=>{
 const code=document.getElementById('public-code'), status=document.getElementById('copy-result');
 try{await navigator.clipboard.writeText(code.value);status.textContent='복사했습니다. 가입 화면의 기사 초대 코드 칸에 붙여넣으세요.';}
 catch{code.focus();code.select();status.textContent='코드를 선택했습니다. Ctrl+C 또는 기기의 복사 메뉴를 이용하세요.';}
});
