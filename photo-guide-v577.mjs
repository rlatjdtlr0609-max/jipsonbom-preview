import {mountPhotoGuide} from './customer-guidance-v577.mjs?v=work942-20261231';
const select=document.getElementById('photo-category');
mountPhotoGuide(select.closest('label'),{select,mode:'public',catalog:true}).open=true;
