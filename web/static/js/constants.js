// DOM references and UI constants.

export const COLORS = ["#ff5e7e","#ff9f43","#feca57","#1dd1a1","#48dbfb","#54a0ff","#5f27cd","#ff6b9d","#00d2d3","#c8d6e5","#ee5253","#10ac84","#576574","#f368e0","#0abde3","#ff793f","#33d9b2","#a29bfe","#fd79a8","#74b9ff"];
export const AVATARS = ["🦊","🐱","🐶","🦁","🐯","🐼","🐨","🐸","🐵","🦄","👽","🤖","💀","🔥","⚡","🌟","🍕","🎧","🚀","👻"];
export const REACTIONS = ["❤️", "👍", "😂", "🔥", "🎉", "😮"];

export const $ = (id) => document.getElementById(id);

export const el = {
  login: $("login"), tabLogin: $("tabLogin"), tabRegister: $("tabRegister"),
  authUser: $("authUser"), displayField: $("displayField"), authDisplay: $("authDisplay"),
  authPass: $("authPass"), authBtn: $("authBtn"), authError: $("authError"),
  app: $("app"), closeSide: $("closeSide"), openSide: $("openSide"),
  meAvatar: $("meAvatar"), meName: $("meName"), meBio: $("meBio"),
  editProfile: $("editProfile"), logoutBtn: $("logoutBtn"),
  addConv: $("addConv"), convList: $("convList"), userList: $("userList"), onlineCount: $("onlineCount"),
  roomEmoji: $("roomEmoji"), roomTitle: $("roomTitle"), roomSub: $("roomSub"),
  searchBtn: $("searchBtn"), pinBtn: $("pinBtn"), muteBtn: $("muteBtn"),
  notifyBtn: $("notifyBtn"), addMember: $("addMember"), leaveRoom: $("leaveRoom"),
  messages: $("messages"), loadOlder: $("loadOlder"),
  typing: $("typing"), typingText: $("typingText"), scrollBtn: $("scrollBtn"),
  replyBar: $("replyBar"), replyText: $("replyText"), replyCancel: $("replyCancel"),
  attachBtn: $("attachBtn"), fileInput: $("fileInput"), voiceBtn: $("voiceBtn"),
  msgInput: $("msgInput"), sendBtn: $("sendBtn"),
  searchModal: $("searchModal"), searchInput: $("searchInput"), searchResults: $("searchResults"),
  searchSubmit: $("searchSubmit"), searchCancel: $("searchCancel"),
  forwardModal: $("forwardModal"), forwardChatList: $("forwardChatList"),
  forwardText: $("forwardText"), forwardSend: $("forwardSend"), forwardCancel: $("forwardCancel"),
  profileModal: $("profileModal"), profName: $("profName"), avGrid: $("avGrid"),
  bioInput: $("bioInput"), colorGrid: $("colorGrid"), profileSave: $("profileSave"), profileCancel: $("profileCancel"),
  dmModal: $("dmModal"), dmUser: $("dmUser"), dmStart: $("dmStart"), dmCancel: $("dmCancel"),
  groupModal: $("groupModal"), groupTitle: $("groupTitle"), groupNameWrap: $("groupNameWrap"),
  groupName: $("groupName"), groupMember: $("groupMember"), groupSelList: $("groupSelList"),
  groupSubmit: $("groupSubmit"), groupCancel: $("groupCancel"),
  lightbox: $("lightbox"), lbClose: $("lbClose"), lbContent: $("lbContent"),
  toast: $("toast"),
};
