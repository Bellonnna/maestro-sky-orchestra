// Brief score directions share the space under the staff. They never
// intercept the baton or change the music when the player ignores them.
class Suggestions {
  constructor(){
    this.text=document.querySelector('#suggestion');
    this.toggle=document.querySelector('#hints');
    this.enabled=true;
    try{this.enabled=localStorage.getItem('maestro-hints')!=='off'}catch{}
    this.toggle.onclick=()=>{
      this.enabled=!this.enabled;
      this.preference();
      this.clear();
      try{localStorage.setItem('maestro-hints',this.enabled?'on':'off')}catch{}
    };
    this.preference();
    this.reset();
  }
  preference(){
    this.toggle.setAttribute('aria-pressed',String(this.enabled));
    this.toggle.querySelector('span').textContent=this.enabled?'开':'关';
  }
  reset(){this.clear();this.next=0;this.last={}}
  clear(){this.text.classList.remove('visible');this.until=0;this.section=null}
  defer(time,seconds){this.clear();this.next=time+seconds}
  beat({section,sectionBar,beat,at,bpm,beats,solo,modulated},blocked){
    if(blocked||modulated||solo||!this.enabled){this.clear();return}
    if(this.section!==section||at>=this.until)this.clear();
    if(beat!==1||sectionBar>0)return;
    const words={
      develop:'放宽挥拍，让低弦渐强',
      tension:'再挥一记重拍，带入高潮',
      tutti:'收小挥幅，听乐声渐远',
      release:'轻点一件乐器，让它独奏'
    }[section];
    if(!words||at<(this.last[section]??-Infinity)+24)return;
    if(section!=='tension'&&at<this.next)return;
    this.last[section]=at;
    this.section=section;
    this.text.textContent=words;
    this.text.classList.add('visible');
    this.until=at+Math.min(4.5,60*beats/bpm*1.45);
    this.next=at+10;
  }
}
window.Suggestions=Suggestions;
