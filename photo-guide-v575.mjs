import {mountPhotoGuide} from './customer-guidance-v575.mjs';
const select=document.getElementById('photo-category');
mountPhotoGuide(select.closest('label'),{select,mode:'public'}).open=true;
