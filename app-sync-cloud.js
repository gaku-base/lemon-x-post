/* Firebase Spark adapter, loaded only when configured. No secrets in frontend. */
(function(){
'use strict';
const CFG=Object.freeze({"apiKey":"AIzaSyC3lsK31RYGf6QBv3wpMPbyL7GppBMoZV4","authDomain":"lemon-post-concierge-sync.firebaseapp.com","projectId":"lemon-post-concierge-sync","messagingSenderId":"494433495251","appId":"1:494433495251:web:8b90d068b9384de9bc0c26"}); // public web configuration, server rules restrict actual data
const SDK='https://www.gstatic.com/firebasejs/12.6.0/';
async function connect(onAuth){
  if(!CFG.apiKey||!CFG.projectId||!CFG.authDomain)throw Error('クラウド同期の初期設定がまだ完了していません');
  const [app,auth,db]=await Promise.all([import(SDK+'firebase-app.js'),import(SDK+'firebase-auth.js'),import(SDK+'firebase-firestore.js')]);
  const instance=app.initializeApp(CFG,'lemon-private-sync');
  const a=auth.getAuth(instance), f=db.getFirestore(instance);
  await auth.setPersistence(a,auth.browserLocalPersistence);
  auth.onAuthStateChanged(a,user=>onAuth(user));
  const user=()=>{if(!a.currentUser)throw Error('Google ログインが必要です');return a.currentUser};
  const state=()=>db.doc(f,'owners',user().uid,'lemon','state');
  const photo=id=>db.doc(f,'owners',user().uid,'photos',id);
  return {
    signIn:()=>auth.signInWithPopup(a,new auth.GoogleAuthProvider()),
    signOut:()=>auth.signOut(a),
    async read(){const s=await db.getDocFromServer(state());return s.exists()?s.data():null},
    async compareWrite(expected,value){
      return db.runTransaction(f,async tx=>{
        const ref=state(),s=await tx.get(ref), cur=s.exists()?s.data():null;
        if((cur?.revision||0)!==expected)return false;
        tx.set(ref,{revision:expected+1,payload:value});return true;
      });
    },
    async putPhoto(id,data){
      const ref=photo(id);await db.runTransaction(f,async tx=>{const s=await tx.get(ref);if(!s.exists())tx.set(ref,{data})});
    },
    async getPhoto(id){const s=await db.getDocFromServer(photo(id));return s.exists()?s.data().data:null}
  };
}
window.LemonSyncCloud={configured:!!CFG.apiKey,connect};
})();
