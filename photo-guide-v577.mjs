import {mountPhotoGuide} from './customer-guidance-v577.mjs?v=work939-20261229';
const select=document.getElementById('photo-category');
mountPhotoGuide(select.closest('label'),{select,mode:'public'}).open=true;
