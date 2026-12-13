import type {ChoiceCandidate} from './choice-schema';
// Candidate IDs are routing data, never copy shown to the owner.
export function choicePublicText(text:string,candidates:ChoiceCandidate[]){
 for(const c of candidates){const escaped=c.id.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');text=text.replace(new RegExp('\\(\\s*'+escaped+'\\s*\\)','g'),'').replace(new RegExp('\\b'+escaped+'\\b','g'),()=>c.name);}
 return text.replace(/\bseen-\d+\b/g,'this bottle').replace(/ +([,.;:])/g,'$1').replace(/ {2,}/g,' ').trim();
}
