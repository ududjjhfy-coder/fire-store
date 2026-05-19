const PASSWORD = "0000";
const defaultAvatarUrls = [
  "https://i.pravatar.cc/80?img=18",
  "https://i.pravatar.cc/80?img=12",
  "https://i.pravatar.cc/80?img=31",
  "https://i.pravatar.cc/80?img=52",
  "https://i.pravatar.cc/80?img=65",
  "https://i.pravatar.cc/80?img=72",
  "https://i.pravatar.cc/80?img=45",
  "https://i.pravatar.cc/80?img=36"
];

function hashString(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

function pickDefaultAvatar(name) {
  const index = hashString(name || 'user') % defaultAvatarUrls.length;
  return defaultAvatarUrls[index];
}

function getProfile() {
  return JSON.parse(localStorage.getItem('groupProfile') || 'null');
}

function setProfile(profile) {
  localStorage.setItem('groupProfile', JSON.stringify(profile));
}

function getMembers() {
  return JSON.parse(localStorage.getItem('groupMembers') || 'null');
}

function setMembers(members) {
  localStorage.setItem('groupMembers', JSON.stringify(members));
}

function ensureMembers() {
  let members = getMembers();
  if (!members) {
    members = [
      { name: 'علي', avatar: pickDefaultAvatar('علي') },
      { name: 'سارة', avatar: pickDefaultAvatar('سارة') },
      { name: 'محمود', avatar: pickDefaultAvatar('محمود') },
      { name: 'ليلى', avatar: pickDefaultAvatar('ليلى') }
    ];
    setMembers(members);
  }
  return members;
}

function addMember(profile) {
  const members = ensureMembers();
  if (!members.some(member => member.name === profile.name)) {
    members.push(profile);
    setMembers(members);
  }
}

function showElement(selector) {
  document.querySelector(selector).classList.remove('hidden');
}

function hideElement(selector) {
  document.querySelector(selector).classList.add('hidden');
}

function renderProfile() {
  const profile = getProfile();
  if (!profile) return;
  const profileBox = document.getElementById('profileBox');
  profileBox.innerHTML = `
    <img src="${profile.avatar}" alt="${profile.name}" class="profile-avatar" />
    <div>
      <p class="profile-name">${profile.name}</p>
      <p class="profile-status">عضو المجموعة الخاصة</p>
    </div>
  `;
  showElement('#profileBox');
}

function renderMembers() {
  const members = ensureMembers();
  const profile = getProfile();
  const items = document.getElementById('memberListItems');
  items.innerHTML = members.map(member => `
    <div class="member-card ${profile && profile.name === member.name ? 'current-member' : ''}">
      <img src="${member.avatar}" alt="${member.name}" class="member-avatar" />
      <div>
        <p class="member-name">${member.name}</p>
        ${profile && profile.name === member.name ? '<p class="member-label">أنت</p>' : ''}
      </div>
    </div>
  `).join('');
  showElement('#memberList');
}

function formatTimestamp(date) {
  return date.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
}

function escapeHtml(text) {
  return text.replace(/[&<>"']/g, function(match) {
    const escape = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return escape[match];
  });
}

function playSendSound() {
  const context = new (window.AudioContext || window.webkitAudioContext)();
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = 'sine';
  oscillator.frequency.value = 880;
  gain.gain.value = 0.12;
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start();
  oscillator.stop(context.currentTime + 0.08);
}

function addMessage(text, type = 'other', senderName) {
  const profile = getProfile();
  const messageList = document.getElementById('message-list');
  const li = document.createElement('li');
  li.className = `message-item ${type}`;
  const author = type === 'me' ? 'أنت' : senderName || 'عضو المجموعة';
  const time = formatTimestamp(new Date());
  li.innerHTML = `
    <span class="message-author">${author}</span>
    <span class="message-body">${escapeHtml(text)}</span>
    <span class="message-time">${time}</span>
  `;
  messageList.appendChild(li);
  messageList.scrollTop = messageList.scrollHeight;
}

function updateGroupSubtitle() {
  const members = ensureMembers();
  const subtitle = document.getElementById('groupSubtitle');
  if (subtitle) {
    subtitle.textContent = `محادثة خاصة • ${members.length} أعضاء`;
  }
}

function openChat() {
  const profile = getProfile();
  if (!profile) {
    showElement('#profileForm');
    return;
  }
  hideElement('#profileForm');
  showElement('#chat');
  renderProfile();
  renderMembers();
  updateGroupSubtitle();
  const messageList = document.getElementById('message-list');
  if (messageList && messageList.children.length === 0) {
    addMessage('مرحباً بك في دردشة المجموعة الخاصة، يمكنك إرسال رسالة لبدء المحادثة.', 'other', 'النظام');
  }
}

document.getElementById('enterBtn').addEventListener('click', function() {
  const val = document.getElementById('pwd').value;
  if (val === PASSWORD) {
    hideElement('.group-access');
    openChat();
  } else {
    alert('كلمة المرور خاطئة');
  }
});

document.getElementById('pwd').addEventListener('keydown', function(event) {
  if (event.key === 'Enter') {
    document.getElementById('enterBtn').click();
  }
});

document.getElementById('msg').addEventListener('keydown', function(event) {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    document.getElementById('sendBtn').click();
  }
});

document.getElementById('profileSaveBtn').addEventListener('click', function() {
  const name = document.getElementById('profileName').value.trim();
  let avatar = document.getElementById('profileAvatar').value.trim();
  if (!name) {
    alert('اكتب اسمك من فضلك');
    return;
  }
  if (!avatar) {
    avatar = pickDefaultAvatar(name);
  }
  const profile = { name, avatar };
  setProfile(profile);
  addMember(profile);
  openChat();
});

document.getElementById('sendBtn').addEventListener('click', function() {
  const msgInput = document.getElementById('msg');
  const text = msgInput.value.trim();
  if (!text) return;
  addMessage(text, 'me');
  playSendSound();
  msgInput.value = '';
});

window.addEventListener('load', function() {
  ensureMembers();
});
