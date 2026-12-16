import {mountPhotoGuide} from './customer-guidance-v577.mjs';
const select=document.getElementById('photo-category');
mountPhotoGuide(select.closest('label'),{select,mode:'public'}).open=true;
