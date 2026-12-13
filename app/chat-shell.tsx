import {useLayoutEffect,useRef,useState,type ReactNode} from 'react';
import {Wine} from 'lucide-react';
import SommelierThinking from './sommelier-thinking';
export type ChatRequest={id:number;question:string;status:'thinking'|'answered'|'failed';answerId?:string;error?:string};
type View={mode:'fresh'|'thinking'|'answer'|'error';answerId?:string};
export default function ChatShell({request,draft,children,composer,onPastPicks}:{request:ChatRequest|null;draft:string;children:ReactNode;composer:ReactNode;onPastPicks:()=>void}){
 const history=useRef<HTMLDivElement>(null),spacer=useRef<HTMLDivElement>(null),stage=useRef<HTMLDivElement>(null),follow=useRef(true);
 // A saved answer is history on entry; only a request made in this visit opens an answer.
 const [view,setView]=useState<View>({mode:request?.status==='thinking'?'thinking':'fresh'});
 const previousRequest=useRef(request);
 useLayoutEffect(()=>{const previous=previousRequest.current;previousRequest.current=request;if(!request||request===previous)return;
  if(request.status==='thinking')setView({mode:'thinking'});
  else if(request.status==='answered'&&request.answerId)setView({mode:'answer',answerId:request.answerId});
  else setView({mode:'error'});
 },[request]);
 useLayoutEffect(()=>{if(draft.trim()&&view.mode==='answer')setView({mode:'fresh'});},[draft,view.mode]);
 useLayoutEffect(()=>{const root=document.documentElement;const previous=root.style.overflow;root.style.overflow='hidden';root.dataset.cellarChat='true';window.scrollTo(0,0);
  const viewport=()=>{const v=window.visualViewport;root.style.setProperty('--chat-viewport-height',`${v?.height??window.innerHeight}px`);root.style.setProperty('--chat-viewport-top',`${v?.offsetTop??0}px`);root.dataset.chatKeyboard=String((v?.height??window.innerHeight)<window.innerHeight-120);};viewport();window.visualViewport?.addEventListener('resize',viewport);window.visualViewport?.addEventListener('scroll',viewport);window.addEventListener('resize',viewport);
  return()=>{root.style.overflow=previous;delete root.dataset.cellarChat;delete root.dataset.chatKeyboard;root.style.removeProperty('--chat-viewport-height');root.style.removeProperty('--chat-viewport-top');window.visualViewport?.removeEventListener('resize',viewport);window.visualViewport?.removeEventListener('scroll',viewport);window.removeEventListener('resize',viewport);};
 },[]);
 useLayoutEffect(()=>{const box=history.current,tail=spacer.current;if(!box||!tail)return;follow.current=true;let frame=0;
  const align=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{const fresh=stage.current;if(fresh){
     fresh.toggleAttribute('data-compact',box.clientHeight<190);
     fresh.style.minHeight=`${Math.max(0,box.clientHeight-12)}px`;
   }
   if(!follow.current)return;
   const target=view.mode==='answer'?Array.from(box.querySelectorAll<HTMLElement>('[data-message-id]')).find(el=>el.dataset.messageId===view.answerId):fresh;
   if(!target)return;
   tail.style.height='0px';
   if(view.mode==='answer')tail.style.height=`${Math.max(0,box.clientHeight-(tail.getBoundingClientRect().top-target.getBoundingClientRect().top)-12)}px`;
   box.scrollTop+=target.getBoundingClientRect().top-box.getBoundingClientRect().top-(view.mode==='answer'?12:0);
  });};
  const observer=new ResizeObserver(align);observer.observe(box);if(box.firstElementChild)observer.observe(box.firstElementChild);align();return()=>{observer.disconnect();cancelAnimationFrame(frame);};
 },[view]);
 return <section className="chat-shell" aria-label="Sommelier conversation"><div className="chat-heading"><div><h1>Your sommelier</h1><p>Guidance from your own collection</p></div><button type="button" className="past-picks-trigger" onClick={onPastPicks}><Wine size={18} strokeWidth={1.5}/>Past picks</button></div><div ref={history} className="chat-history" tabIndex={0} aria-label="Conversation history" onWheel={()=>{follow.current=false}} onTouchStart={()=>{follow.current=false}} onKeyDown={e=>{if(['ArrowUp','ArrowDown','PageUp','PageDown','Home','End'].includes(e.key))follow.current=false}}><div className="chat-history-content">{children}{view.mode!=='answer'&&<div ref={stage} className={'chat-fresh-stage chat-fresh-stage--'+view.mode} aria-label={view.mode==='fresh'?'New question. Scroll up for past chats.':undefined}>{view.mode==='fresh'&&!draft.trim()&&<div className="sommelier-welcome">
     <img src="/art/sommelier-glass.webp" alt=""/>
     <p>What’s on the menu tonight?</p>
   </div>}
   {view.mode==='thinking'&&<><div className="message user chat-submitted"><small>You</small><p>{request?.question}</p></div><SommelierThinking/></>}{view.mode==='error'&&<div className="notice" role="alert"><p>{request?.error||'Your sommelier could not reply. Please try again.'}</p><small>Your question is still in the message bar.</small></div>}</div>}<div ref={spacer} aria-hidden="true" className="chat-tail"/></div></div><div className="chat-composer">{composer}</div></section>;
}
