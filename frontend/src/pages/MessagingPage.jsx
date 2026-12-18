// import React, { useState, useRef, useEffect } from "react";
// import {
//   Hash,
//   Plus,
//   Search,
//   ChevronDown,
//   ChevronRight,
//   MessageSquare,
//   Headphones,
//   MoreHorizontal,
//   Paperclip,
//   Smile,
//   Send,
//   AtSign,
//   Bold,
//   Italic,
//   List,
//   Menu,
//   X,
//   PanelRight,
//   Pin,
//   Users,
//   Circle,
//   CheckCheck,
//   Reply,
//   Edit2,
//   Trash2,
//   Phone,
//   Video,
//   Info,
// } from "lucide-react";

// const currentUser = {
//   id: 1,
//   name: "Vaishnavi Dwivedi",
//   role: "Frontend Developer",
//   avatar: "VD",
//   color: "bg-violet-600",
//   online: true,
// };

// const initialChannels = [
//   { id: 1, name: "general", unread: 0 },
//   { id: 2, name: "engineering", unread: 3 },
//   { id: 3, name: "design", unread: 0 },
//   { id: 4, name: "random", unread: 0 },
//   { id: 5, name: "announcements", unread: 1 },
// ];

// const initialPeople = [
//   {
//     id: 2,
//     name: "Rahul Sharma",
//     role: "Backend Developer",
//     avatar: "RS",
//     color: "bg-orange-500",
//     online: true,
//   },
//   {
//     id: 3,
//     name: "Ananya Verma",
//     role: "UI/UX Designer",
//     avatar: "AV",
//     color: "bg-pink-500",
//     online: true,
//   },
//   {
//     id: 4,
//     name: "Aman Gupta",
//     role: "Product Manager",
//     avatar: "AG",
//     color: "bg-blue-600",
//     online: false,
//   },
//   {
//     id: 5,
//     name: "Priya Singh",
//     role: "QA Engineer",
//     avatar: "PS",
//     color: "bg-emerald-600",
//     online: true,
//   },
// ];

// const initialMessages = [
//   {
//     id: 1,
//     user: "Rahul Sharma",
//     avatar: "RS",
//     color: "bg-orange-500",
//     time: "09:30 AM",
//     date: "Today",
//     content: "Good morning team! Has everyone checked the latest API changes?",
//     reactions: [
//       { emoji: "👀", count: 2 },
//       { emoji: "👍", count: 1 },
//     ],
//     replies: 2,
//   },
//   {
//     id: 2,
//     user: "Ananya Verma",
//     avatar: "AV",
//     color: "bg-pink-500",
//     time: "09:34 AM",
//     date: "Today",
//     content:
//       "Yes! I've reviewed the new API structure. The response format looks good. Just one small thing regarding error handling.",
//     reactions: [{ emoji: "❤️", count: 2 }],
//     replies: 0,
//   },
//   {
//     id: 3,
//     user: "Vaishnavi Dwivedi",
//     avatar: "VD",
//     color: "bg-violet-600",
//     time: "09:38 AM",
//     date: "Today",
//     content:
//       "I'm integrating the APIs on the frontend today. We should also discuss the chat module integration.",
//     reactions: [{ emoji: "🚀", count: 3 }],
//     replies: 1,
//     mine: true,
//   },
//   {
//     id: 4,
//     user: "Rahul Sharma",
//     avatar: "RS",
//     color: "bg-orange-500",
//     time: "09:42 AM",
//     date: "Today",
//     content: "Sounds good! I'll share the updated API documentation shortly.",
//     reactions: [],
//     replies: 0,
//   },
//   {
//     id: 5,
//     user: "Priya Singh",
//     avatar: "PS",
//     color: "bg-emerald-600",
//     time: "09:46 AM",
//     date: "Today",
//     content:
//       "I've also completed the initial testing. Everything looks good so far.",
//     reactions: [{ emoji: "🎉", count: 2 }],
//     replies: 0,
//   },
// ];

// const Avatar = ({ person, size = "md", showStatus = false }) => {
//   const sizes = {
//     sm: "h-7 w-7 text-[10px]",
//     md: "h-9 w-9 text-xs",
//     lg: "h-10 w-10 text-sm",
//   };

//   return (
//     <div className="relative shrink-0">
//       <div
//         className={`${sizes[size]} ${person.color} rounded-lg flex items-center justify-center text-white font-semibold`}
//       >
//         {person.avatar}
//       </div>
//       {showStatus && (
//         <span
//           className={`absolute -bottom-1 -right-1 h-3 w-3 rounded-full border-2 border-white ${person.online ? "bg-emerald-500" : "bg-gray-400"}`}
//         />
//       )}
//     </div>
//   );
// };

// const MessagingPage = () => {
//   const [activeTab, setActiveTab] = useState("channel");
//   const [activeChannel, setActiveChannel] = useState(initialChannels[1]);
//   const [activePerson, setActivePerson] = useState(null);
//   const [messages, setMessages] = useState(initialMessages);
//   const [messageText, setMessageText] = useState("");
//   const [search, setSearch] = useState("");
//   const [showChannels, setShowChannels] = useState(true);
//   const [showPeople, setShowPeople] = useState(true);
//   const [showThread, setShowThread] = useState(false);
//   const [threadMessage, setThreadMessage] = useState(null);
//   const [threadText, setThreadText] = useState("");
//   const [threadReplies, setThreadReplies] = useState({});
//   const [showMobileSidebar, setShowMobileSidebar] = useState(false);
//   const [showMembers, setShowMembers] = useState(false);
//   const [editingId, setEditingId] = useState(null);
//   const [editText, setEditText] = useState("");
//   const [showNewChannel, setShowNewChannel] = useState(false);
//   const [channels, setChannels] = useState(initialChannels);
//   const [showEmoji, setShowEmoji] = useState(null);

//   const messageEndRef = useRef(null);
//   const inputRef = useRef(null);

//   useEffect(() => {
//     messageEndRef.current?.scrollIntoView({ behavior: "smooth" });
//   }, [messages, threadReplies]);

//   const filteredChannels = channels.filter((c) =>
//     c.name.toLowerCase().includes(search.toLowerCase()),
//   );

//   const filteredPeople = initialPeople.filter((p) =>
//     p.name.toLowerCase().includes(search.toLowerCase()),
//   );

//   const selectChannel = (channel) => {
//     setActiveChannel(channel);
//     setActivePerson(null);
//     setActiveTab("channel");
//     setShowThread(false);
//     setShowMobileSidebar(false);
//   };

//   const selectPerson = (person) => {
//     setActivePerson(person);
//     setActiveChannel(null);
//     setActiveTab("dm");
//     setShowThread(false);
//     setShowMobileSidebar(false);
//   };

//   const sendMessage = () => {
//     const content = messageText.trim();
//     if (!content) return;

//     const newMessage = {
//       id: Date.now(),
//       user: currentUser.name,
//       avatar: currentUser.avatar,
//       color: currentUser.color,
//       time: new Date().toLocaleTimeString([], {
//         hour: "2-digit",
//         minute: "2-digit",
//       }),
//       date: "Today",
//       content,
//       reactions: [],
//       replies: 0,
//       mine: true,
//     };

//     setMessages((prev) => [...prev, newMessage]);
//     setMessageText("");
//     inputRef.current?.focus();
//   };

//   const addReaction = (messageId, emoji) => {
//     setMessages((prev) =>
//       prev.map((message) => {
//         if (message.id !== messageId) return message;

//         const existing = message.reactions.find((r) => r.emoji === emoji);

//         return {
//           ...message,
//           reactions: existing
//             ? message.reactions.map((r) =>
//                 r.emoji === emoji ? { ...r, count: r.count + 1 } : r,
//               )
//             : [...message.reactions, { emoji, count: 1 }],
//         };
//       }),
//     );
//     setShowEmoji(null);
//   };

//   const saveEdit = (id) => {
//     if (!editText.trim()) return;
//     setMessages((prev) =>
//       prev.map((m) => (m.id === id ? { ...m, content: editText.trim() } : m)),
//     );
//     setEditingId(null);
//   };

//   const deleteMessage = (id) => {
//     setMessages((prev) => prev.filter((m) => m.id !== id));
//   };

//   const openThread = (message) => {
//     setThreadMessage(message);
//     setShowThread(true);
//   };

//   const sendThreadReply = () => {
//     if (!threadText.trim() || !threadMessage) return;

//     setThreadReplies((prev) => ({
//       ...prev,
//       [threadMessage.id]: [
//         ...(prev[threadMessage.id] || []),
//         {
//           id: Date.now(),
//           user: currentUser.name,
//           avatar: currentUser.avatar,
//           color: currentUser.color,
//           content: threadText.trim(),
//           time: new Date().toLocaleTimeString([], {
//             hour: "2-digit",
//             minute: "2-digit",
//           }),
//         },
//       ],
//     }));

//     setThreadText("");
//   };

//   const createChannel = () => {
//     const name = window.prompt("Enter channel name");
//     if (!name?.trim()) return;

//     const newChannel = {
//       id: Date.now(),
//       name: name.trim().toLowerCase().replace(/\s+/g, "-"),
//       unread: 0,
//     };

//     setChannels((prev) => [...prev, newChannel]);
//     selectChannel(newChannel);
//     setShowNewChannel(false);
//   };

//   const workspaceSidebar = (
//     <div className="flex flex-col h-full bg-[#f8f8fb] border-r border-gray-200">
//       {/* Workspace */}
//       <div className="h-[65px] px-4 flex items-center justify-between border-b border-gray-200 shrink-0">
//         <div className="flex items-center gap-3 min-w-0">
//           <div className="h-9 w-9 rounded-xl bg-violet-700 flex items-center justify-center text-white font-bold text-lg">
//             W
//           </div>
//           <div className="min-w-0">
//             <p className="font-bold text-[14px] text-gray-900 truncate">
//               WorkSphere
//             </p>
//             <p className="text-[11px] text-gray-500">Workspace</p>
//           </div>
//         </div>
//         <button className="p-1.5 rounded-md hover:bg-gray-200">
//           <ChevronDown size={17} className="text-gray-500" />
//         </button>
//       </div>

//       {/* Search */}
//       <div className="px-3 pt-4 pb-3">
//         <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-lg px-3 h-9 focus-within:border-violet-400 focus-within:ring-2 focus-within:ring-violet-100">
//           <Search size={15} className="text-gray-400" />
//           <input
//             value={search}
//             onChange={(e) => setSearch(e.target.value)}
//             placeholder="Search"
//             className="bg-transparent outline-none text-xs w-full text-gray-700 placeholder:text-gray-400"
//           />
//           <span className="text-[10px] text-gray-400 border border-gray-200 rounded px-1.5 py-0.5">
//             ⌘ K
//           </span>
//         </div>
//       </div>

//       {/* Navigation */}
//       <div className="px-2 pb-2">
//         <button className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-200/70">
//           <MessageSquare size={17} />
//           <span>Threads</span>
//         </button>
//         <button className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-200/70">
//           <AtSign size={17} />
//           <span>Mentions & reactions</span>
//         </button>
//         <button className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-200/70">
//           <Headphones size={17} />
//           <span>Huddles</span>
//         </button>
//       </div>

//       <div className="border-t border-gray-200 mx-3" />

//       {/* Channel list */}
//       <div className="flex-1 overflow-y-auto px-2 py-3 space-y-5">
//         <div>
//           <div className="flex items-center justify-between px-2 mb-2">
//             <button
//               onClick={() => setShowChannels(!showChannels)}
//               className="flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-gray-900"
//             >
//               {showChannels ? (
//                 <ChevronDown size={14} />
//               ) : (
//                 <ChevronRight size={14} />
//               )}
//               Channels
//             </button>
//             <button
//               onClick={createChannel}
//               className="p-1 rounded hover:bg-gray-200 text-gray-500"
//             >
//               <Plus size={16} />
//             </button>
//           </div>

//           {showChannels && (
//             <div className="space-y-0.5">
//               {filteredChannels.map((channel) => (
//                 <button
//                   key={channel.id}
//                   onClick={() => selectChannel(channel)}
//                   className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-[13px] transition-colors ${
//                     activeChannel?.id === channel.id
//                       ? "bg-violet-100 text-violet-800 font-semibold"
//                       : "text-gray-600 hover:bg-gray-200/70"
//                   }`}
//                 >
//                   <Hash size={16} className="shrink-0 opacity-70" />
//                   <span className="truncate flex-1 text-left">
//                     {channel.name}
//                   </span>
//                   {channel.unread > 0 && (
//                     <span className="bg-violet-600 text-white rounded-full text-[10px] px-1.5 py-0.5">
//                       {channel.unread}
//                     </span>
//                   )}
//                 </button>
//               ))}
//               <button
//                 onClick={createChannel}
//                 className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-gray-500 hover:text-violet-700"
//               >
//                 <Plus size={15} />
//                 Add channels
//               </button>
//             </div>
//           )}
//         </div>

//         {/* Direct messages */}
//         <div>
//           <div className="flex items-center justify-between px-2 mb-2">
//             <button
//               onClick={() => setShowPeople(!showPeople)}
//               className="flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-gray-900"
//             >
//               {showPeople ? (
//                 <ChevronDown size={14} />
//               ) : (
//                 <ChevronRight size={14} />
//               )}
//               Direct messages
//             </button>
//             <button className="p-1 rounded hover:bg-gray-200 text-gray-500">
//               <Plus size={16} />
//             </button>
//           </div>

//           {showPeople && (
//             <div className="space-y-0.5">
//               {filteredPeople.map((person) => (
//                 <button
//                   key={person.id}
//                   onClick={() => selectPerson(person)}
//                   className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-md transition-colors ${
//                     activePerson?.id === person.id
//                       ? "bg-violet-100 text-violet-800"
//                       : "hover:bg-gray-200/70 text-gray-600"
//                   }`}
//                 >
//                   <Avatar person={person} size="sm" showStatus />
//                   <span
//                     className={`text-[12px] truncate flex-1 text-left ${activePerson?.id === person.id ? "font-semibold" : ""}`}
//                   >
//                     {person.name}
//                   </span>
//                 </button>
//               ))}
//               <button className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-gray-500 hover:text-violet-700">
//                 <Plus size={15} />
//                 Add coworkers
//               </button>
//             </div>
//           )}
//         </div>
//       </div>

//       {/* User profile */}
//       <div className="border-t border-gray-200 p-3 shrink-0">
//         <div className="flex items-center gap-2.5 p-2 rounded-lg hover:bg-gray-200/70 cursor-pointer">
//           <Avatar person={currentUser} size="md" showStatus />
//           <div className="min-w-0 flex-1">
//             <p className="text-xs font-semibold text-gray-900 truncate">
//               {currentUser.name}
//             </p>
//             <p className="text-[10px] text-gray-500">Active</p>
//           </div>
//           <MoreHorizontal size={18} className="text-gray-500" />
//         </div>
//       </div>
//     </div>
//   );

//   const activeName = activePerson?.name || activeChannel?.name || "general";

//   return (
//     <div className="h-[calc(100vh-0px)] min-h-[600px] w-full bg-white flex overflow-hidden text-gray-900">
//       {/* Mobile sidebar backdrop */}
//       {showMobileSidebar && (
//         <div
//           className="fixed inset-0 bg-black/30 z-40 lg:hidden"
//           onClick={() => setShowMobileSidebar(false)}
//         />
//       )}

//       {/* Sidebar */}
//       <aside
//         className={`fixed lg:static inset-y-0 left-0 z-50 w-[270px] shrink-0 transform transition-transform duration-200 lg:translate-x-0 ${
//           showMobileSidebar ? "translate-x-0" : "-translate-x-full"
//         }`}
//       >
//         {workspaceSidebar}
//       </aside>

//       {/* Main chat */}
//       <main className="flex-1 min-w-0 flex flex-col bg-white">
//         {/* Chat header */}
//         <header className="h-[65px] border-b border-gray-200 flex items-center justify-between px-4 md:px-6 shrink-0">
//           <div className="flex items-center gap-3 min-w-0">
//             <button
//               onClick={() => setShowMobileSidebar(true)}
//               className="lg:hidden p-1.5 hover:bg-gray-100 rounded-md"
//             >
//               <Menu size={20} />
//             </button>

//             {activePerson ? (
//               <Avatar person={activePerson} size="md" showStatus />
//             ) : (
//               <div className="h-9 w-9 rounded-lg bg-gray-100 flex items-center justify-center">
//                 <Hash size={19} className="text-gray-600" />
//               </div>
//             )}

//             <div className="min-w-0">
//               <div className="flex items-center gap-2">
//                 <h1 className="font-bold text-[15px] truncate">{activeName}</h1>
//                 <ChevronDown size={15} className="text-gray-400" />
//               </div>
//               <p className="text-[11px] text-gray-500 truncate">
//                 {activePerson
//                   ? activePerson.online
//                     ? "Active now"
//                     : "Away"
//                   : "Engineering and product discussions"}
//               </p>
//             </div>
//           </div>

//           <div className="flex items-center gap-1.5">
//             <div className="hidden sm:flex items-center -space-x-2 mr-2">
//               {initialPeople.slice(0, 3).map((p) => (
//                 <div key={p.id} className="border-2 border-white rounded-lg">
//                   <Avatar person={p} size="sm" />
//                 </div>
//               ))}
//               <span className="h-7 w-7 rounded-lg border-2 border-white bg-gray-100 flex items-center justify-center text-[9px] font-semibold text-gray-600">
//                 +4
//               </span>
//             </div>

//             <button
//               onClick={() => setShowMembers(!showMembers)}
//               className="hidden sm:flex items-center gap-1.5 border border-gray-200 rounded-lg px-2.5 py-2 text-xs text-gray-600 hover:bg-gray-50"
//             >
//               <Users size={15} />7
//             </button>
//             <button
//               className="p-2 rounded-lg hover:bg-gray-100 text-gray-500"
//               title="Call"
//             >
//               <Phone size={17} />
//             </button>
//             <button
//               className="p-2 rounded-lg hover:bg-gray-100 text-gray-500"
//               title="Video"
//             >
//               <Video size={17} />
//             </button>
//             <button
//               className="p-2 rounded-lg hover:bg-gray-100 text-gray-500"
//               title="Pinned messages"
//             >
//               <Pin size={17} />
//             </button>
//             <button
//               className="p-2 rounded-lg hover:bg-gray-100 text-gray-500"
//               title="More information"
//             >
//               <Info size={17} />
//             </button>
//           </div>
//         </header>

//         {/* Chat messages */}
//         <div className="flex-1 overflow-y-auto px-4 md:px-7 py-5">
//           <div className="max-w-5xl mx-auto">
//             <div className="flex items-center justify-center mb-7">
//               <div className="border border-gray-200 rounded-full px-4 py-1.5 text-[11px] font-semibold text-gray-600 bg-white">
//                 Today
//               </div>
//             </div>

//             <div className="space-y-6">
//               {messages.map((message) => (
//                 <div key={message.id} className="group flex gap-3">
//                   <Avatar
//                     person={{
//                       avatar: message.avatar,
//                       color: message.color,
//                     }}
//                     size="lg"
//                   />

//                   <div className="flex-1 min-w-0">
//                     <div className="flex items-center gap-2 flex-wrap">
//                       <span className="text-[13px] font-bold text-gray-900">
//                         {message.user}
//                       </span>
//                       {message.mine && (
//                         <span className="text-[9px] px-1.5 py-0.5 rounded bg-violet-50 text-violet-700 font-semibold">
//                           You
//                         </span>
//                       )}
//                       <span className="text-[10px] text-gray-400">
//                         {message.time}
//                       </span>
//                     </div>

//                     {editingId === message.id ? (
//                       <div className="mt-2">
//                         <textarea
//                           value={editText}
//                           onChange={(e) => setEditText(e.target.value)}
//                           className="w-full border border-violet-300 rounded-lg p-3 text-sm outline-none focus:ring-2 focus:ring-violet-100"
//                           rows={2}
//                         />
//                         <div className="flex gap-2 mt-2">
//                           <button
//                             onClick={() => saveEdit(message.id)}
//                             className="px-3 py-1.5 bg-violet-600 text-white rounded-md text-xs"
//                           >
//                             Save
//                           </button>
//                           <button
//                             onClick={() => setEditingId(null)}
//                             className="px-3 py-1.5 border rounded-md text-xs"
//                           >
//                             Cancel
//                           </button>
//                         </div>
//                       </div>
//                     ) : (
//                       <p className="text-[13px] leading-[1.7] text-gray-700 mt-1 whitespace-pre-wrap break-words">
//                         {message.content}
//                       </p>
//                     )}

//                     {/* Reactions */}
//                     {message.reactions.length > 0 && (
//                       <div className="flex flex-wrap items-center gap-1.5 mt-2">
//                         {message.reactions.map((reaction, index) => (
//                           <button
//                             key={index}
//                             onClick={() =>
//                               addReaction(message.id, reaction.emoji)
//                             }
//                             className="flex items-center gap-1.5 px-2 py-1 rounded-full border border-gray-200 bg-white hover:bg-violet-50 hover:border-violet-200 text-xs"
//                           >
//                             <span>{reaction.emoji}</span>
//                             <span className="text-gray-600">
//                               {reaction.count}
//                             </span>
//                           </button>
//                         ))}
//                         <button
//                           onClick={() =>
//                             setShowEmoji(
//                               showEmoji === message.id ? null : message.id,
//                             )
//                           }
//                           className="p-1 rounded-full border border-gray-200 text-gray-400 hover:text-violet-600"
//                         >
//                           <Smile size={13} />
//                         </button>
//                       </div>
//                     )}

//                     {message.replies > 0 && (
//                       <button
//                         onClick={() => openThread(message)}
//                         className="mt-2 flex items-center gap-2 text-xs text-violet-700 hover:underline"
//                       >
//                         <div className="flex -space-x-1.5">
//                           <Avatar
//                             person={{ avatar: "RS", color: "bg-orange-500" }}
//                             size="sm"
//                           />
//                           <Avatar
//                             person={{ avatar: "AV", color: "bg-pink-500" }}
//                             size="sm"
//                           />
//                         </div>
//                         {message.replies +
//                           (threadReplies[message.id]?.length || 0)}{" "}
//                         replies
//                         <span className="text-gray-400">
//                           Last reply just now
//                         </span>
//                       </button>
//                     )}

//                     {showEmoji === message.id && (
//                       <div className="flex gap-2 mt-2 p-2 border border-gray-200 bg-white rounded-lg shadow-sm w-fit">
//                         {["👍", "❤️", "😂", "🎉", "🚀", "👀"].map((emoji) => (
//                           <button
//                             key={emoji}
//                             onClick={() => addReaction(message.id, emoji)}
//                             className="hover:scale-125 transition-transform"
//                           >
//                             {emoji}
//                           </button>
//                         ))}
//                       </div>
//                     )}
//                   </div>

//                   {/* Hover actions */}
//                   <div className="hidden group-hover:flex self-start items-center gap-0.5 border border-gray-200 bg-white rounded-lg shadow-sm p-1">
//                     <button
//                       onClick={() =>
//                         setShowEmoji(
//                           showEmoji === message.id ? null : message.id,
//                         )
//                       }
//                       title="React"
//                       className="p-1.5 rounded hover:bg-gray-100 text-gray-500"
//                     >
//                       <Smile size={15} />
//                     </button>
//                     <button
//                       onClick={() => openThread(message)}
//                       title="Reply in thread"
//                       className="p-1.5 rounded hover:bg-gray-100 text-gray-500"
//                     >
//                       <Reply size={15} />
//                     </button>
//                     {message.mine && (
//                       <>
//                         <button
//                           onClick={() => {
//                             setEditingId(message.id);
//                             setEditText(message.content);
//                           }}
//                           title="Edit"
//                           className="p-1.5 rounded hover:bg-gray-100 text-gray-500"
//                         >
//                           <Edit2 size={14} />
//                         </button>
//                         <button
//                           onClick={() => deleteMessage(message.id)}
//                           title="Delete"
//                           className="p-1.5 rounded hover:bg-red-50 text-gray-500 hover:text-red-600"
//                         >
//                           <Trash2 size={14} />
//                         </button>
//                       </>
//                     )}
//                     <button className="p-1.5 rounded hover:bg-gray-100 text-gray-500">
//                       <MoreHorizontal size={15} />
//                     </button>
//                   </div>
//                 </div>
//               ))}
//             </div>

//             <div ref={messageEndRef} />
//           </div>
//         </div>

//         {/* Composer */}
//         <div className="px-4 md:px-7 pb-5 pt-2 shrink-0">
//           <div className="max-w-5xl mx-auto border border-gray-300 rounded-xl overflow-hidden focus-within:border-violet-400 focus-within:ring-2 focus-within:ring-violet-100 transition-all">
//             <textarea
//               ref={inputRef}
//               value={messageText}
//               onChange={(e) => setMessageText(e.target.value)}
//               onKeyDown={(e) => {
//                 if (e.key === "Enter" && !e.shiftKey) {
//                   e.preventDefault();
//                   sendMessage();
//                 }
//               }}
//               placeholder={`Message ${activePerson ? activePerson.name : "#" + activeName}`}
//               rows={2}
//               className="w-full resize-none outline-none px-4 pt-4 pb-2 text-[13px] text-gray-800 placeholder:text-gray-400"
//             />

//             <div className="flex items-center justify-between px-3 pb-3">
//               <div className="flex items-center gap-1">
//                 <button className="p-2 rounded-md hover:bg-gray-100 text-gray-500">
//                   <Plus size={17} />
//                 </button>
//                 <button className="p-2 rounded-md hover:bg-gray-100 text-gray-500">
//                   <Bold size={15} />
//                 </button>
//                 <button className="p-2 rounded-md hover:bg-gray-100 text-gray-500">
//                   <Italic size={15} />
//                 </button>
//                 <button className="p-2 rounded-md hover:bg-gray-100 text-gray-500">
//                   <List size={16} />
//                 </button>
//                 <div className="h-5 w-px bg-gray-200 mx-1" />
//                 <button className="p-2 rounded-md hover:bg-gray-100 text-gray-500">
//                   <Paperclip size={16} />
//                 </button>
//                 <button className="p-2 rounded-md hover:bg-gray-100 text-gray-500">
//                   <Smile size={16} />
//                 </button>
//                 <button className="p-2 rounded-md hover:bg-gray-100 text-gray-500">
//                   <AtSign size={16} />
//                 </button>
//               </div>

//               <div className="flex items-center gap-3">
//                 <span className="hidden sm:block text-[10px] text-gray-400">
//                   Enter to send · Shift + Enter for new line
//                 </span>
//                 <button
//                   onClick={sendMessage}
//                   disabled={!messageText.trim()}
//                   className="h-8 w-9 flex items-center justify-center rounded-lg bg-violet-600 text-white hover:bg-violet-700 disabled:bg-gray-200 disabled:text-gray-400 transition-colors"
//                 >
//                   <Send size={15} />
//                 </button>
//               </div>
//             </div>
//           </div>
//         </div>
//       </main>

//       {/* Thread panel */}
//       {showThread && threadMessage && (
//         <aside className="fixed inset-0 z-50 bg-white lg:static lg:z-auto lg:w-[360px] lg:shrink-0 border-l border-gray-200 flex flex-col">
//           <div className="h-[65px] px-4 border-b border-gray-200 flex items-center justify-between shrink-0">
//             <div>
//               <h2 className="font-bold text-sm">Thread</h2>
//               <p className="text-[10px] text-gray-500">#{activeName}</p>
//             </div>
//             <button
//               onClick={() => setShowThread(false)}
//               className="p-2 rounded-lg hover:bg-gray-100"
//             >
//               <X size={18} className="text-gray-500" />
//             </button>
//           </div>

//           <div className="flex-1 overflow-y-auto p-4">
//             <div className="flex gap-3">
//               <Avatar
//                 person={{
//                   avatar: threadMessage.avatar,
//                   color: threadMessage.color,
//                 }}
//               />
//               <div className="min-w-0">
//                 <div className="flex items-center gap-2">
//                   <span className="font-bold text-xs">
//                     {threadMessage.user}
//                   </span>
//                   <span className="text-[10px] text-gray-400">
//                     {threadMessage.time}
//                   </span>
//                 </div>
//                 <p className="text-xs text-gray-700 leading-relaxed mt-1">
//                   {threadMessage.content}
//                 </p>
//               </div>
//             </div>

//             <div className="border-t border-gray-200 my-5 pt-3">
//               <span className="text-[11px] font-semibold text-gray-500">
//                 {threadReplies[threadMessage.id]?.length || 0} replies
//               </span>
//             </div>

//             <div className="space-y-5">
//               {(threadReplies[threadMessage.id] || []).map((reply) => (
//                 <div key={reply.id} className="flex gap-2.5">
//                   <Avatar
//                     person={{ avatar: reply.avatar, color: reply.color }}
//                     size="sm"
//                   />
//                   <div>
//                     <div className="flex gap-2 items-center">
//                       <span className="font-semibold text-xs">
//                         {reply.user}
//                       </span>
//                       <span className="text-[10px] text-gray-400">
//                         {reply.time}
//                       </span>
//                     </div>
//                     <p className="text-xs text-gray-700 mt-1">
//                       {reply.content}
//                     </p>
//                   </div>
//                 </div>
//               ))}
//             </div>
//           </div>

//           <div className="p-3 border-t border-gray-200">
//             <div className="border border-gray-300 rounded-lg overflow-hidden focus-within:border-violet-400">
//               <textarea
//                 value={threadText}
//                 onChange={(e) => setThreadText(e.target.value)}
//                 placeholder="Reply..."
//                 rows={2}
//                 className="w-full resize-none p-3 outline-none text-xs"
//               />
//               <div className="flex justify-end p-2">
//                 <button
//                   onClick={sendThreadReply}
//                   disabled={!threadText.trim()}
//                   className="bg-violet-600 hover:bg-violet-700 disabled:bg-gray-200 text-white p-2 rounded-md"
//                 >
//                   <Send size={14} />
//                 </button>
//               </div>
//             </div>
//           </div>
//         </aside>
//       )}
//     </div>
//   );
// };

// export default MessagingPage;

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Hash,
  Plus,
  Search,
  ChevronDown,
  ChevronRight,
  MessageSquare,
  Headphones,
  MoreHorizontal,
  Paperclip,
  Smile,
  Send,
  AtSign,
  Bold,
  Italic,
  List,
  Menu,
  X,
  Pin,
  Users,
  Reply,
  Edit2,
  Trash2,
  Phone,
  Video,
  Info,
  Loader2,
} from "lucide-react";
import { io } from "socket.io-client";
import { api } from "../services/api";

const SOCKET_URL = "http://localhost:5000";
const CHAT = "/worksphere/api/v1/chat";

const endpoints = {
  members: `${CHAT}/members`,
  conversations: `${CHAT}/conversations`,
  unread: `${CHAT}/conversations/unread`,
  createConversation: `${CHAT}/conversations`,
  discoverChannels: `${CHAT}/channels/discover`,
  messages: (id) => `${CHAT}/conversations/${id}/messages`,
  read: (id) => `${CHAT}/conversations/${id}/read`,
  joinChannel: (id) => `${CHAT}/channels/${id}/join`,
  editMessage: (id) => `${CHAT}/messages/${id}`,
  deleteMessage: (id) => `${CHAT}/messages/${id}`,
  reaction: (id) => `${CHAT}/messages/${id}/reactions`,
};

const getData = (response) =>
  response?.data?.data ?? response?.data ?? response;

const getError = (error) =>
  error?.data?.message || error?.message || "Something went wrong";

const getToken = () => localStorage.getItem("authToken");

const getStoredUser = () => {
  try {
    return JSON.parse(
      localStorage.getItem("user") || localStorage.getItem("userData") || "{}",
    );
  } catch {
    return {};
  }
};

const initials = (name = "") =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase() || "?";

const COLORS = [
  "bg-violet-600",
  "bg-orange-500",
  "bg-pink-500",
  "bg-blue-600",
  "bg-emerald-600",
  "bg-cyan-600",
];

const colorFor = (value = "") => {
  let hash = 0;
  for (let i = 0; i < value.length; i++) {
    hash = value.charCodeAt(i) + ((hash << 5) - hash);
  }
  return COLORS[Math.abs(hash) % COLORS.length];
};

const formatTime = (date) => {
  if (!date) return "";
  return new Date(date).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
};

const Avatar = ({ person, size = "md", showStatus = false }) => {
  const sizes = {
    sm: "h-7 w-7 text-[10px]",
    md: "h-9 w-9 text-xs",
    lg: "h-10 w-10 text-sm",
  };

  return (
    <div className="relative shrink-0">
      {person?.profilePicture ? (
        <img
          src={person.profilePicture}
          alt={person.name}
          className={`${sizes[size]} rounded-lg object-cover`}
        />
      ) : (
        <div
          className={`${sizes[size]} ${
            person?.color || colorFor(person?.name || "")
          } rounded-lg flex items-center justify-center text-white font-semibold`}
        >
          {person?.avatar || initials(person?.name)}
        </div>
      )}

      {showStatus && (
        <span
          className={`absolute -bottom-1 -right-1 h-3 w-3 rounded-full border-2 border-white ${
            person?.online ? "bg-emerald-500" : "bg-gray-400"
          }`}
        />
      )}
    </div>
  );
};

const MessagingPage = () => {
  const storedUser = useMemo(() => getStoredUser(), []);

  const [members, setMembers] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [activeConversation, setActiveConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [unreadCounts, setUnreadCounts] = useState({});
  const [onlineMembers, setOnlineMembers] = useState([]);
  const [typingUsers, setTypingUsers] = useState([]);
  const [messageText, setMessageText] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const [showChannels, setShowChannels] = useState(true);
  const [showPeople, setShowPeople] = useState(true);
  const [showMobileSidebar, setShowMobileSidebar] = useState(false);
  const [showThread, setShowThread] = useState(false);
  const [threadMessage, setThreadMessage] = useState(null);
  const [threadReplies, setThreadReplies] = useState([]);
  const [threadText, setThreadText] = useState("");
  const [threadLoading, setThreadLoading] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editText, setEditText] = useState("");
  const [showEmoji, setShowEmoji] = useState(null);
  const [showNewChannel, setShowNewChannel] = useState(false);

  const [newChannelName, setNewChannelName] = useState("");
  const [newChannelDescription, setNewChannelDescription] = useState("");

  const socketRef = useRef(null);
  const inputRef = useRef(null);
  const messageEndRef = useRef(null);
  const activeConversationRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const currentMemberIdRef = useRef(null);

  const currentUser = useMemo(
    () => ({
      id: currentMemberIdRef.current,
      name: storedUser.name || storedUser.fullName || storedUser.email || "You",
      avatar: initials(
        storedUser.name || storedUser.fullName || storedUser.email || "You",
      ),
      profilePicture:
        storedUser.profilePicture || storedUser.profile_picture || null,
      color: "bg-violet-600",
      online: true,
    }),
    [storedUser],
  );

  const getMember = useCallback(
    (memberId) => {
      if (memberId === currentMemberIdRef.current) return currentUser;

      const member = members.find(
        (item) => String(item.memberId) === String(memberId),
      );

      if (!member) {
        return {
          memberId,
          name: "Unknown member",
          avatar: "?",
          color: "bg-gray-500",
          online: onlineMembers.includes(String(memberId)),
        };
      }

      return {
        ...member,
        avatar: initials(member.name),
        color: colorFor(member.name),
        online: onlineMembers.includes(String(member.memberId)),
      };
    },
    [members, currentUser, onlineMembers],
  );

  const getConversationName = useCallback(
    (conversation) => {
      if (!conversation) return "";

      if (conversation.type === "CHANNEL" || conversation.type === "GROUP") {
        return conversation.name || "Unnamed conversation";
      }

      const otherMember = conversation.members?.find(
        (item) => String(item.memberId) !== String(currentMemberIdRef.current),
      );

      return otherMember
        ? getMember(otherMember.memberId).name
        : "Direct message";
    },
    [getMember],
  );

  const isChannel = activeConversation?.type === "CHANNEL";

  const channels = useMemo(
    () => conversations.filter((item) => item.type === "CHANNEL"),
    [conversations],
  );

  const directMessages = useMemo(
    () =>
      conversations.filter(
        (item) => item.type === "DIRECT" || item.type === "GROUP",
      ),
    [conversations],
  );

  const filteredChannels = channels.filter((conversation) =>
    getConversationName(conversation)
      .toLowerCase()
      .includes(search.toLowerCase()),
  );

  const filteredPeople = members.filter((person) =>
    person.name?.toLowerCase().includes(search.toLowerCase()),
  );

  const getConversationUnread = (conversationId) =>
    unreadCounts[String(conversationId)] || 0;

  const loadMembers = useCallback(async () => {
    const response = await api.get(endpoints.members);
    const data = getData(response);
    setMembers(Array.isArray(data) ? data : []);
  }, []);

  const loadConversations = useCallback(async () => {
    const response = await api.get(endpoints.conversations);
    const data = getData(response);
    const list = Array.isArray(data) ? data : [];

    setConversations(list);

    // The members endpoint excludes the logged-in member.
    // Infer our organization-member UUID from conversation membership.
    const otherIds = new Set(members.map((member) => String(member.memberId)));
    const ownId = list
      .flatMap((conversation) =>
        (conversation.members || []).map((member) => String(member.memberId)),
      )
      .find((id) => !otherIds.has(id));

    if (ownId) currentMemberIdRef.current = ownId;

    return list;
  }, [members]);

  const loadUnreadCounts = useCallback(async () => {
    try {
      const response = await api.get(endpoints.unread);
      const data = getData(response);

      const counts = {};
      (Array.isArray(data) ? data : []).forEach((item) => {
        counts[String(item.conversationId)] = item.unreadCount || 0;
      });

      setUnreadCounts(counts);
    } catch (err) {
      console.error("Unable to load unread counts:", getError(err));
    }
  }, []);

  const loadMessages = useCallback(async (conversationId) => {
    if (!conversationId) return;

    setMessagesLoading(true);
    setError("");

    try {
      const response = await api.get(
        `${endpoints.messages(conversationId)}?limit=50`,
      );

      const data = getData(response);
      setMessages(data.messages || []);
    } catch (err) {
      setError(getError(err));
      setMessages([]);
    } finally {
      setMessagesLoading(false);
    }
  }, []);

  const markRead = useCallback(async (conversationId, messageId) => {
    if (!conversationId) return;

    try {
      await api.post(endpoints.read(conversationId), {
        ...(messageId ? { messageId } : {}),
      });

      setUnreadCounts((previous) => ({
        ...previous,
        [String(conversationId)]: 0,
      }));
    } catch (err) {
      console.error("Unable to mark conversation read:", getError(err));
    }
  }, []);

  // Initial data
  useEffect(() => {
    let cancelled = false;

    const initialize = async () => {
      setLoading(true);
      setError("");

      try {
        await loadMembers();
      } catch (err) {
        if (!cancelled) setError(getError(err));
      }

      if (cancelled) return;

      try {
        const response = await api.get(endpoints.conversations);
        const data = getData(response);
        const list = Array.isArray(data) ? data : [];

        if (cancelled) return;

        setConversations(list);

        const otherIds = new Set(
          members.map((member) => String(member.memberId)),
        );

        const ownId = list
          .flatMap((conversation) =>
            (conversation.members || []).map((member) =>
              String(member.memberId),
            ),
          )
          .find((id) => !otherIds.has(id));

        if (ownId) currentMemberIdRef.current = ownId;

        if (list.length) {
          setActiveConversation(list[0]);
        }
      } catch (err) {
        if (!cancelled) setError(getError(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    initialize();

    return () => {
      cancelled = true;
    };
  }, [loadMembers]);

  // Load unread counts
  useEffect(() => {
    loadUnreadCounts();
  }, [loadUnreadCounts]);

  // Socket connection and global listeners
  useEffect(() => {
    const token = getToken();

    if (!token) {
      setError("Authentication token not found. Please log in again.");
      return;
    }

    const socket = io(SOCKET_URL, {
      auth: { token },
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });

    socketRef.current = socket;

    socket.on("connect", () => {
      socket.emit("presence:get", (response) => {
        if (response?.success) {
          setOnlineMembers((response.onlineMemberIds || []).map(String));
        }
      });
    });

    socket.on("connect_error", (err) => {
      console.error("Chat socket connection error:", err.message);
    });

    socket.on("presence:update", (payload) => {
      setOnlineMembers((previous) => {
        const memberId = String(payload.memberId);

        if (payload.status === "online") {
          return previous.includes(memberId)
            ? previous
            : [...previous, memberId];
        }

        return previous.filter((id) => id !== memberId);
      });
    });

    socket.on("message:new", (payload) => {
      const conversationId = String(payload.conversationId);
      const message = payload.message;

      if (!message) return;

      if (String(activeConversationRef.current?._id) === conversationId) {
        setMessages((previous) => {
          if (
            previous.some(
              (item) =>
                String(item._id || item.id) ===
                String(message._id || message.id),
            )
          ) {
            return previous;
          }

          return [...previous, message];
        });

        markRead(conversationId, message._id || message.id);
      } else {
        setUnreadCounts((previous) => ({
          ...previous,
          [conversationId]: (previous[conversationId] || 0) + 1,
        }));
      }

      setConversations((previous) =>
        previous.map((conversation) =>
          String(conversation._id) === conversationId
            ? {
                ...conversation,
                lastMessageAt: message.createdAt,
                lastMessagePreview: message.content,
              }
            : conversation,
        ),
      );
    });

    socket.on("message:updated", (payload) => {
      const message = payload.message;
      if (!message) return;

      setMessages((previous) =>
        previous.map((item) =>
          String(item._id || item.id) === String(message._id || message.id)
            ? message
            : item,
        ),
      );
    });

    socket.on("message:deleted", (payload) => {
      const message = payload.message;

      if (message) {
        setMessages((previous) =>
          previous.map((item) =>
            String(item._id || item.id) === String(message._id || message.id)
              ? message
              : item,
          ),
        );
      } else {
        setMessages((previous) =>
          previous.filter(
            (item) => String(item._id || item.id) !== String(payload.messageId),
          ),
        );
      }
    });

    socket.on("message:reaction", (payload) => {
      setMessages((previous) =>
        previous.map((item) =>
          String(item._id || item.id) === String(payload.messageId)
            ? { ...item, reactions: payload.reactions || [] }
            : item,
        ),
      );
    });

    socket.on("typing:update", (payload) => {
      if (
        String(payload.conversationId) !==
        String(activeConversationRef.current?._id)
      ) {
        return;
      }

      setTypingUsers((previous) => {
        const filtered = previous.filter(
          (item) => String(item.memberId) !== String(payload.memberId),
        );

        return payload.isTyping ? [...filtered, payload] : filtered;
      });
    });

    socket.on("notification:new", () => {
      loadUnreadCounts();
    });

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
      socketRef.current = null;

      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
    };
  }, [loadUnreadCounts, markRead]);

  // Join the selected conversation and load its messages
  useEffect(() => {
    if (!activeConversation?._id) return;

    const conversationId = String(activeConversation._id);
    activeConversationRef.current = activeConversation;

    setMessages([]);
    setTypingUsers([]);
    setShowThread(false);

    const socket = socketRef.current;

    if (socket?.connected) {
      socket.emit("conversation:join", { conversationId }, (response) => {
        if (!response?.success) {
          setError(response?.message || "Unable to join conversation");
        }
      });
    }

    loadMessages(conversationId);

    return () => {
      socket?.emit("conversation:leave", { conversationId });
    };
  }, [activeConversation?._id, loadMessages]);

  // Mark the latest message as read after loading messages
  useEffect(() => {
    if (!activeConversation?._id || !messages.length) return;

    const lastMessage = messages[messages.length - 1];
    markRead(activeConversation._id, lastMessage?._id || lastMessage?.id);
  }, [activeConversation?._id, messages.length, markRead]);

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const selectConversation = (conversation) => {
    if (!conversation) return;

    setActiveConversation(conversation);
    setShowMobileSidebar(false);
    setShowThread(false);
    setError("");
  };

  // Start or open a direct conversation
  const selectPerson = async (person) => {
    try {
      setError("");

      const response = await api.post(endpoints.createConversation, {
        type: "DIRECT",
        memberIds: [person.memberId],
      });

      const conversation = getData(response);

      setConversations((previous) => {
        const exists = previous.some(
          (item) => String(item._id) === String(conversation._id),
        );

        return exists
          ? previous.map((item) =>
              String(item._id) === String(conversation._id)
                ? conversation
                : item,
            )
          : [conversation, ...previous];
      });

      selectConversation(conversation);
    } catch (err) {
      setError(getError(err));
    }
  };

  const createChannel = async (event) => {
    event.preventDefault();

    if (!newChannelName.trim()) return;

    try {
      setError("");

      const response = await api.post(endpoints.createConversation, {
        type: "CHANNEL",
        name: newChannelName.trim().toLowerCase().replace(/\s+/g, "-"),
        description: newChannelDescription.trim(),
        isPrivate: false,
      });

      const conversation = getData(response);

      setConversations((previous) => [
        conversation,
        ...previous.filter(
          (item) => String(item._id) !== String(conversation._id),
        ),
      ]);

      selectConversation(conversation);
      setNewChannelName("");
      setNewChannelDescription("");
      setShowNewChannel(false);
    } catch (err) {
      setError(getError(err));
    }
  };

  const sendMessage = async () => {
    const content = messageText.trim();
    const conversationId = activeConversation?._id;

    if (!content || !conversationId || sending) return;

    const socket = socketRef.current;

    if (!socket?.connected) {
      setError("Chat connection is unavailable. Please try again.");
      return;
    }

    setSending(true);
    setError("");

    const clientMessageId = crypto.randomUUID();

    socket.emit(
      "message:send",
      {
        conversationId: String(conversationId),
        content,
        clientMessageId,
      },
      (response) => {
        setSending(false);

        if (!response?.success) {
          setError(response?.message || "Unable to send message");
          return;
        }

        const savedMessage = response.data;

        setMessages((previous) => {
          const exists = previous.some(
            (item) =>
              item.clientMessageId === clientMessageId ||
              String(item._id || item.id) ===
                String(savedMessage._id || savedMessage.id),
          );

          return exists ? previous : [...previous, savedMessage];
        });

        setMessageText("");
        inputRef.current?.focus();
      },
    );
  };

  const handleTyping = (value) => {
    setMessageText(value);

    const socket = socketRef.current;
    const conversationId = activeConversation?._id;

    if (!socket?.connected || !conversationId) return;

    socket.emit("typing:start", {
      conversationId: String(conversationId),
    });

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    typingTimeoutRef.current = setTimeout(() => {
      socket.emit("typing:stop", {
        conversationId: String(conversationId),
      });
    }, 1200);
  };

  const addReaction = async (messageId, emoji) => {
    try {
      setShowEmoji(null);

      const response = await api.post(endpoints.reaction(messageId), { emoji });

      const reactions = getData(response);

      setMessages((previous) =>
        previous.map((message) =>
          String(message._id || message.id) === String(messageId)
            ? { ...message, reactions }
            : message,
        ),
      );
    } catch (err) {
      setError(getError(err));
    }
  };

  const saveEdit = async (messageId) => {
    if (!editText.trim()) return;

    try {
      const response = await api.patch(endpoints.editMessage(messageId), {
        content: editText.trim(),
      });

      const updatedMessage = getData(response);

      setMessages((previous) =>
        previous.map((message) =>
          String(message._id || message.id) === String(messageId)
            ? updatedMessage
            : message,
        ),
      );

      setEditingId(null);
      setEditText("");
    } catch (err) {
      setError(getError(err));
    }
  };

  const deleteMessage = async (messageId) => {
    if (!window.confirm("Delete this message for everyone?")) return;

    try {
      await api.delete(endpoints.deleteMessage(messageId));

      setMessages((previous) =>
        previous.map((message) =>
          String(message._id || message.id) === String(messageId)
            ? {
                ...message,
                content: "This message was deleted",
                deletedAt: new Date().toISOString(),
              }
            : message,
        ),
      );
    } catch (err) {
      setError(getError(err));
    }
  };

  const openThread = async (message) => {
    setThreadMessage(message);
    setThreadReplies([]);
    setShowThread(true);
    setThreadLoading(true);

    try {
      const response = await api.get(
        `${endpoints.messages(activeConversation._id)}?limit=50&threadRootId=${message._id || message.id}`,
      );

      const data = getData(response);
      setThreadReplies(data.messages || []);
    } catch (err) {
      setError(getError(err));
    } finally {
      setThreadLoading(false);
    }
  };

  const sendThreadReply = async () => {
    if (!threadText.trim() || !threadMessage) return;

    try {
      const response = await api.post(
        endpoints.messages(activeConversation._id),
        {
          content: threadText.trim(),
          replyTo: threadMessage._id || threadMessage.id,
          threadRootId:
            threadMessage.threadRootId || threadMessage._id || threadMessage.id,
        },
      );

      const reply = getData(response);

      setThreadReplies((previous) => [...previous, reply]);
      setThreadText("");
    } catch (err) {
      setError(getError(err));
    }
  };

  const joinChannel = async (conversation) => {
    try {
      const response = await api.post(
        endpoints.joinChannel(conversation._id),
        {},
      );

      const joined = getData(response);

      setConversations((previous) => [joined, ...previous]);
      selectConversation(joined);
    } catch (err) {
      setError(getError(err));
    }
  };

  const workspaceSidebar = (
    <div className="flex flex-col h-full bg-[#f8f8fb] border-r border-gray-200">
      <div className="h-[65px] px-4 flex items-center justify-between border-b border-gray-200 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-9 w-9 rounded-xl bg-violet-700 flex items-center justify-center text-white font-bold text-lg">
            W
          </div>
          <div className="min-w-0">
            <p className="font-bold text-[14px] text-gray-900 truncate">
              WorkSphere
            </p>
            <p className="text-[11px] text-gray-500">Workspace</p>
          </div>
        </div>
        <button className="p-1.5 rounded-md hover:bg-gray-200">
          <ChevronDown size={17} className="text-gray-500" />
        </button>
      </div>

      <div className="px-3 pt-4 pb-3">
        <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-lg px-3 h-9 focus-within:border-violet-400 focus-within:ring-2 focus-within:ring-violet-100">
          <Search size={15} className="text-gray-400" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search people and channels"
            className="bg-transparent outline-none text-xs w-full text-gray-700 placeholder:text-gray-400"
          />
        </div>
      </div>

      <div className="px-2 pb-2">
        <button
          onClick={() => setShowThread(true)}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-200/70"
        >
          <MessageSquare size={17} />
          <span>Threads</span>
        </button>
        <button className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-200/70">
          <AtSign size={17} />
          <span>Mentions & reactions</span>
        </button>
        <button className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-200/70">
          <Headphones size={17} />
          <span>Huddles</span>
        </button>
      </div>

      <div className="border-t border-gray-200 mx-3" />

      <div className="flex-1 overflow-y-auto px-2 py-3 space-y-5">
        <div>
          <div className="flex items-center justify-between px-2 mb-2">
            <button
              onClick={() => setShowChannels(!showChannels)}
              className="flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-gray-900"
            >
              {showChannels ? (
                <ChevronDown size={14} />
              ) : (
                <ChevronRight size={14} />
              )}
              Channels
            </button>

            <button
              onClick={() => setShowNewChannel(true)}
              className="p-1 rounded hover:bg-gray-200 text-gray-500"
            >
              <Plus size={16} />
            </button>
          </div>

          {showChannels && (
            <div className="space-y-0.5">
              {filteredChannels.map((conversation) => (
                <button
                  key={conversation._id}
                  onClick={() => selectConversation(conversation)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-[13px] ${
                    String(activeConversation?._id) === String(conversation._id)
                      ? "bg-violet-100 text-violet-800 font-semibold"
                      : "text-gray-600 hover:bg-gray-200/70"
                  }`}
                >
                  <Hash size={16} className="shrink-0 opacity-70" />
                  <span className="truncate flex-1 text-left">
                    {getConversationName(conversation)}
                  </span>
                  {getConversationUnread(conversation._id) > 0 && (
                    <span className="bg-violet-600 text-white rounded-full text-[10px] px-1.5 py-0.5">
                      {getConversationUnread(conversation._id)}
                    </span>
                  )}
                </button>
              ))}

              {!filteredChannels.length && (
                <p className="px-3 py-2 text-xs text-gray-400">
                  No channels yet
                </p>
              )}
            </div>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between px-2 mb-2">
            <button
              onClick={() => setShowPeople(!showPeople)}
              className="flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-gray-900"
            >
              {showPeople ? (
                <ChevronDown size={14} />
              ) : (
                <ChevronRight size={14} />
              )}
              Direct messages
            </button>
          </div>

          {showPeople && (
            <div className="space-y-0.5">
              {directMessages.map((conversation) => {
                const name = getConversationName(conversation);
                const otherMember = conversation.members?.find(
                  (item) =>
                    String(item.memberId) !==
                    String(currentMemberIdRef.current),
                );
                const person = otherMember
                  ? getMember(otherMember.memberId)
                  : { name };

                return (
                  <button
                    key={conversation._id}
                    onClick={() => selectConversation(conversation)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-md ${
                      String(activeConversation?._id) ===
                      String(conversation._id)
                        ? "bg-violet-100 text-violet-800"
                        : "hover:bg-gray-200/70 text-gray-600"
                    }`}
                  >
                    <Avatar
                      person={{
                        ...person,
                        online: onlineMembers.includes(
                          String(otherMember?.memberId),
                        ),
                      }}
                      size="sm"
                      showStatus
                    />
                    <span className="text-[12px] truncate flex-1 text-left">
                      {name}
                    </span>
                    {getConversationUnread(conversation._id) > 0 && (
                      <span className="bg-violet-600 text-white rounded-full text-[10px] px-1.5 py-0.5">
                        {getConversationUnread(conversation._id)}
                      </span>
                    )}
                  </button>
                );
              })}

              <p className="px-2 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-wide text-gray-400">
                Start a conversation
              </p>

              {filteredPeople.map((person) => (
                <button
                  key={person.memberId}
                  onClick={() => selectPerson(person)}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md hover:bg-gray-200/70 text-gray-600"
                >
                  <Avatar
                    person={{
                      ...person,
                      avatar: initials(person.name),
                      color: colorFor(person.name),
                      online: onlineMembers.includes(String(person.memberId)),
                    }}
                    size="sm"
                    showStatus
                  />
                  <span className="text-[12px] truncate flex-1 text-left">
                    {person.name}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="border-t border-gray-200 p-3 shrink-0">
        <div className="flex items-center gap-2.5 p-2 rounded-lg hover:bg-gray-200/70">
          <Avatar person={currentUser} size="md" showStatus />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-gray-900 truncate">
              {currentUser.name}
            </p>
            <p className="text-[10px] text-gray-500">Active</p>
          </div>
          <MoreHorizontal size={18} className="text-gray-500" />
        </div>
      </div>
    </div>
  );

  const activeName = getConversationName(activeConversation);

  return (
    <div className="h-screen min-h-[600px] w-full bg-white flex overflow-hidden text-gray-900">
      {showMobileSidebar && (
        <div
          className="fixed inset-0 bg-black/30 z-40 lg:hidden"
          onClick={() => setShowMobileSidebar(false)}
        />
      )}

      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-[270px] shrink-0 transform transition-transform duration-200 lg:translate-x-0 ${
          showMobileSidebar ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {workspaceSidebar}
      </aside>

      <main className="flex-1 min-w-0 flex flex-col bg-white">
        <header className="h-[65px] border-b border-gray-200 flex items-center justify-between px-4 md:px-6 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setShowMobileSidebar(true)}
              className="lg:hidden p-1.5 hover:bg-gray-100 rounded-md"
            >
              <Menu size={20} />
            </button>

            {activeConversation?.type === "CHANNEL" ? (
              <div className="h-9 w-9 rounded-lg bg-gray-100 flex items-center justify-center">
                <Hash size={19} className="text-gray-600" />
              </div>
            ) : (
              <Avatar
                person={{
                  name: activeName,
                  avatar: initials(activeName),
                  color: colorFor(activeName),
                  online: activeConversation?.members?.some((item) =>
                    onlineMembers.includes(String(item.memberId)),
                  ),
                }}
                size="md"
                showStatus={activeConversation?.type === "DIRECT"}
              />
            )}

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-bold text-[15px] truncate">
                  {activeName || "Select a conversation"}
                </h1>
                {activeConversation && (
                  <ChevronDown size={15} className="text-gray-400" />
                )}
              </div>
              <p className="text-[11px] text-gray-500 truncate">
                {activeConversation?.type === "CHANNEL"
                  ? activeConversation.description || "Channel discussion"
                  : activeConversation?.type === "DIRECT"
                    ? "Direct message"
                    : activeConversation?.type === "GROUP"
                      ? "Group conversation"
                      : "Your workspace messages"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              className="p-2 rounded-lg hover:bg-gray-100 text-gray-500"
              title="Call (not implemented)"
            >
              <Phone size={17} />
            </button>
            <button
              className="p-2 rounded-lg hover:bg-gray-100 text-gray-500"
              title="Video (not implemented)"
            >
              <Video size={17} />
            </button>
            <button
              className="p-2 rounded-lg hover:bg-gray-100 text-gray-500"
              title="Pinned messages"
            >
              <Pin size={17} />
            </button>
            <button
              className="p-2 rounded-lg hover:bg-gray-100 text-gray-500"
              title="More information"
            >
              <Info size={17} />
            </button>
          </div>
        </header>

        {error && (
          <div className="mx-4 mt-3 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700 flex items-center justify-between gap-3">
            <span>{error}</span>
            <button onClick={() => setError("")}>
              <X size={14} />
            </button>
          </div>
        )}

        {!activeConversation ? (
          <div className="flex-1 flex flex-col items-center justify-center text-gray-400">
            {loading ? (
              <Loader2 className="animate-spin mb-3" />
            ) : (
              <MessageSquare size={35} className="mb-3" />
            )}
            <p className="text-sm">
              {loading
                ? "Loading conversations..."
                : "Select a conversation to start chatting"}
            </p>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-4 md:px-7 py-5">
              <div className="max-w-5xl mx-auto">
                <div className="flex items-center justify-center mb-7">
                  <div className="border border-gray-200 rounded-full px-4 py-1.5 text-[11px] font-semibold text-gray-600 bg-white">
                    Messages
                  </div>
                </div>

                {messagesLoading ? (
                  <div className="flex justify-center py-12">
                    <Loader2 className="animate-spin text-violet-600" />
                  </div>
                ) : messages.length === 0 ? (
                  <div className="text-center py-16">
                    <div className="h-12 w-12 rounded-xl bg-violet-50 flex items-center justify-center mx-auto mb-3">
                      <MessageSquare className="text-violet-600" />
                    </div>
                    <p className="text-sm font-semibold text-gray-800">
                      This is the beginning of your conversation
                    </p>
                    <p className="text-xs text-gray-400 mt-1">
                      Send the first message below.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {messages.map((message) => {
                      const sender = getMember(message.senderId);
                      const mine =
                        String(message.senderId) ===
                        String(currentMemberIdRef.current);
                      const messageId = message._id || message.id;

                      return (
                        <div key={messageId} className="group flex gap-3">
                          <Avatar person={sender} size="lg" />

                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-[13px] font-bold text-gray-900">
                                {sender.name}
                              </span>
                              {mine && (
                                <span className="text-[9px] px-1.5 py-0.5 rounded bg-violet-50 text-violet-700 font-semibold">
                                  You
                                </span>
                              )}
                              <span className="text-[10px] text-gray-400">
                                {formatTime(message.createdAt)}
                              </span>
                              {message.editedAt && (
                                <span className="text-[10px] text-gray-400">
                                  (edited)
                                </span>
                              )}
                            </div>

                            <p className="text-[13px] leading-[1.7] text-gray-700 mt-1 whitespace-pre-wrap break-words">
                              {message.content}
                            </p>

                            {message.attachments?.map((attachment) => (
                              <a
                                key={attachment._id || attachment.url}
                                href={attachment.url}
                                target="_blank"
                                rel="noreferrer"
                                className="block text-xs text-violet-700 underline mt-2"
                              >
                                {attachment.name || "Attachment"}
                              </a>
                            ))}

                            {editingId === messageId && (
                              <div className="mt-2">
                                <textarea
                                  value={editText}
                                  onChange={(event) =>
                                    setEditText(event.target.value)
                                  }
                                  className="w-full border border-violet-300 rounded-lg p-3 text-sm outline-none focus:ring-2 focus:ring-violet-100"
                                  rows={2}
                                />
                                <div className="flex gap-2 mt-2">
                                  <button
                                    onClick={() => saveEdit(messageId)}
                                    className="px-3 py-1.5 bg-violet-600 text-white rounded-md text-xs"
                                  >
                                    Save
                                  </button>
                                  <button
                                    onClick={() => setEditingId(null)}
                                    className="px-3 py-1.5 border rounded-md text-xs"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            )}

                            {message.reactions?.length > 0 && (
                              <div className="flex flex-wrap items-center gap-1.5 mt-2">
                                {message.reactions.map((reaction) => (
                                  <button
                                    key={reaction.emoji}
                                    onClick={() =>
                                      addReaction(messageId, reaction.emoji)
                                    }
                                    className="flex items-center gap-1.5 px-2 py-1 rounded-full border border-gray-200 bg-white hover:bg-violet-50 text-xs"
                                  >
                                    <span>{reaction.emoji}</span>
                                    <span className="text-gray-600">
                                      {reaction.memberIds?.length || 0}
                                    </span>
                                  </button>
                                ))}
                              </div>
                            )}

                            <div className="flex items-center gap-3 mt-2">
                              <button
                                onClick={() => openThread(message)}
                                className="flex items-center gap-1.5 text-xs text-violet-700 hover:underline"
                              >
                                <Reply size={13} />
                                Reply in thread
                              </button>

                              <button
                                onClick={() =>
                                  setShowEmoji(
                                    showEmoji === messageId ? null : messageId,
                                  )
                                }
                                className="text-xs text-gray-400 hover:text-violet-600"
                              >
                                <Smile size={14} />
                              </button>
                            </div>

                            {showEmoji === messageId && (
                              <div className="flex gap-2 mt-2 p-2 border border-gray-200 bg-white rounded-lg shadow-sm w-fit">
                                {["👍", "❤️", "😂", "🎉", "🚀", "👀"].map(
                                  (emoji) => (
                                    <button
                                      key={emoji}
                                      onClick={() =>
                                        addReaction(messageId, emoji)
                                      }
                                      className="hover:scale-125 transition-transform"
                                    >
                                      {emoji}
                                    </button>
                                  ),
                                )}
                              </div>
                            )}
                          </div>

                          {mine && (
                            <div className="hidden group-hover:flex self-start items-center gap-0.5 border border-gray-200 bg-white rounded-lg shadow-sm p-1">
                              <button
                                onClick={() => {
                                  setEditingId(messageId);
                                  setEditText(message.content || "");
                                }}
                                title="Edit"
                                className="p-1.5 rounded hover:bg-gray-100 text-gray-500"
                              >
                                <Edit2 size={14} />
                              </button>
                              <button
                                onClick={() => deleteMessage(messageId)}
                                title="Delete"
                                className="p-1.5 rounded hover:bg-red-50 text-gray-500 hover:text-red-600"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {typingUsers.length > 0 && (
                  <p className="text-xs text-gray-400 mt-5">
                    {typingUsers.map((item) => item.name).join(", ")} typing...
                  </p>
                )}

                <div ref={messageEndRef} />
              </div>
            </div>

            <div className="px-4 md:px-7 pb-5 pt-2 shrink-0">
              <div className="max-w-5xl mx-auto border border-gray-300 rounded-xl overflow-hidden focus-within:border-violet-400 focus-within:ring-2 focus-within:ring-violet-100 transition-all">
                <textarea
                  ref={inputRef}
                  value={messageText}
                  onChange={(event) => handleTyping(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      sendMessage();
                    }
                  }}
                  placeholder={`Message ${isChannel ? "#" : ""}${activeName}`}
                  rows={2}
                  className="w-full resize-none outline-none px-4 pt-4 pb-2 text-[13px] text-gray-800 placeholder:text-gray-400"
                />

                <div className="flex items-center justify-between px-3 pb-3">
                  <div className="flex items-center gap-1">
                    <button className="p-2 rounded-md hover:bg-gray-100 text-gray-500">
                      <Plus size={17} />
                    </button>
                    <button className="p-2 rounded-md hover:bg-gray-100 text-gray-500">
                      <Bold size={15} />
                    </button>
                    <button className="p-2 rounded-md hover:bg-gray-100 text-gray-500">
                      <Italic size={15} />
                    </button>
                    <button className="p-2 rounded-md hover:bg-gray-100 text-gray-500">
                      <List size={16} />
                    </button>
                    <div className="h-5 w-px bg-gray-200 mx-1" />
                    <button className="p-2 rounded-md hover:bg-gray-100 text-gray-500">
                      <Paperclip size={16} />
                    </button>
                    <button className="p-2 rounded-md hover:bg-gray-100 text-gray-500">
                      <Smile size={16} />
                    </button>
                    <button className="p-2 rounded-md hover:bg-gray-100 text-gray-500">
                      <AtSign size={16} />
                    </button>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="hidden sm:block text-[10px] text-gray-400">
                      Enter to send · Shift + Enter for new line
                    </span>
                    <button
                      onClick={sendMessage}
                      disabled={!messageText.trim() || sending}
                      className="h-8 w-9 flex items-center justify-center rounded-lg bg-violet-600 text-white hover:bg-violet-700 disabled:bg-gray-200 disabled:text-gray-400"
                    >
                      {sending ? (
                        <Loader2 size={15} className="animate-spin" />
                      ) : (
                        <Send size={15} />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </main>

      {showThread && threadMessage && (
        <aside className="fixed inset-0 z-50 bg-white lg:static lg:z-auto lg:w-[360px] lg:shrink-0 border-l border-gray-200 flex flex-col">
          <div className="h-[65px] px-4 border-b border-gray-200 flex items-center justify-between shrink-0">
            <div>
              <h2 className="font-bold text-sm">Thread</h2>
              <p className="text-[10px] text-gray-500">{activeName}</p>
            </div>
            <button
              onClick={() => setShowThread(false)}
              className="p-2 rounded-lg hover:bg-gray-100"
            >
              <X size={18} className="text-gray-500" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4">
            <div className="flex gap-3">
              <Avatar person={getMember(threadMessage.senderId)} size="md" />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-xs">
                    {getMember(threadMessage.senderId).name}
                  </span>
                  <span className="text-[10px] text-gray-400">
                    {formatTime(threadMessage.createdAt)}
                  </span>
                </div>
                <p className="text-xs text-gray-700 leading-relaxed mt-1">
                  {threadMessage.content}
                </p>
              </div>
            </div>

            <div className="border-t border-gray-200 my-5 pt-3">
              <span className="text-[11px] font-semibold text-gray-500">
                {threadReplies.length} replies
              </span>
            </div>

            {threadLoading ? (
              <Loader2 className="animate-spin text-violet-600" size={18} />
            ) : (
              <div className="space-y-5">
                {threadReplies.map((reply) => (
                  <div key={reply._id || reply.id} className="flex gap-2.5">
                    <Avatar person={getMember(reply.senderId)} size="sm" />
                    <div>
                      <div className="flex gap-2 items-center">
                        <span className="font-semibold text-xs">
                          {getMember(reply.senderId).name}
                        </span>
                        <span className="text-[10px] text-gray-400">
                          {formatTime(reply.createdAt)}
                        </span>
                      </div>
                      <p className="text-xs text-gray-700 mt-1">
                        {reply.content}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="p-3 border-t border-gray-200">
            <div className="border border-gray-300 rounded-lg overflow-hidden focus-within:border-violet-400">
              <textarea
                value={threadText}
                onChange={(event) => setThreadText(event.target.value)}
                placeholder="Reply..."
                rows={2}
                className="w-full resize-none p-3 outline-none text-xs"
              />
              <div className="flex justify-end p-2">
                <button
                  onClick={sendThreadReply}
                  disabled={!threadText.trim()}
                  className="bg-violet-600 hover:bg-violet-700 disabled:bg-gray-200 text-white p-2 rounded-md"
                >
                  <Send size={14} />
                </button>
              </div>
            </div>
          </div>
        </aside>
      )}

      {showNewChannel && (
        <div className="fixed inset-0 z-[60] bg-black/40 flex items-center justify-center p-4">
          <form
            onSubmit={createChannel}
            className="bg-white rounded-xl shadow-xl w-full max-w-md p-5"
          >
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-bold text-base">Create a channel</h2>
              <button
                type="button"
                onClick={() => setShowNewChannel(false)}
                className="p-2 hover:bg-gray-100 rounded-lg"
              >
                <X size={18} />
              </button>
            </div>

            <label className="block text-xs font-semibold text-gray-700 mb-2">
              Channel name
            </label>
            <input
              value={newChannelName}
              onChange={(event) => setNewChannelName(event.target.value)}
              placeholder="e.g. engineering"
              className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm outline-none focus:border-violet-400"
              required
            />

            <label className="block text-xs font-semibold text-gray-700 mt-4 mb-2">
              Description
            </label>
            <textarea
              value={newChannelDescription}
              onChange={(event) => setNewChannelDescription(event.target.value)}
              placeholder="What is this channel about?"
              rows={3}
              className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm outline-none focus:border-violet-400 resize-none"
            />

            <div className="flex justify-end gap-2 mt-5">
              <button
                type="button"
                onClick={() => setShowNewChannel(false)}
                className="px-4 py-2 rounded-lg border text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!newChannelName.trim()}
                className="px-4 py-2 rounded-lg bg-violet-600 text-white text-sm disabled:opacity-50"
              >
                Create channel
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default MessagingPage;
