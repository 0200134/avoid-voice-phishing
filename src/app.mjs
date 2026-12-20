import { analyze } from './analyze.mjs';

const message = document.querySelector('#message');
const links = document.querySelector('#links');
const result = document.querySelector('#result');
const voiceStatus = document.querySelector('#voice-status');

function element(tag, text, className) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

function render() {
  result.replaceChildren();
  if (!message.value.trim() && !links.value.trim()) {
    result.append(element('p', '내용이나 링크를 입력하면 의심 신호를 확인합니다.'));
    return;
  }

  const analysis = analyze(message.value, links.value);
  const statusText = {
    high: '주의: 여러 의심 신호가 함께 발견되었습니다.',
    warning: '확인 필요: 의심 신호가 발견되었습니다.',
    none: '입력 내용에서 정해진 의심 신호를 찾지 못했습니다.',
  };
  result.append(element('p', statusText[analysis.level], `status ${analysis.level}`));
  result.append(element('p', '규칙 기반 결과로, 사기 여부나 안전을 판단할 수 없습니다.'));

  if (analysis.textFindings.length) {
    result.append(element('h3', '대화·문자 신호'));
    const list = element('ul', '', 'findings');
    for (const finding of analysis.textFindings) list.append(element('li', finding.label));
    result.append(list);
  }
  if (analysis.links.length) {
    result.append(element('h3', '링크 확인'));
    const list = element('ul', '', 'findings');
    for (const link of analysis.links) {
      const item = element('li', '');
      item.append(element('strong', link.input));
      item.append(document.createTextNode(`: ${link.findings.length ? link.findings.join(' ') : '확인한 형식상 의심 신호가 없습니다. 안전을 보장하지 않습니다.'}`));
      list.append(item);
    }
    result.append(list);
  }
}

message.addEventListener('input', render);
links.addEventListener('input', render);
document.querySelector('#clear').addEventListener('click', () => {
  message.value = '';
  links.value = '';
  render();
  message.focus();
});

document.querySelector('#speak').addEventListener('click', () => {
  if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) {
    voiceStatus.textContent = '이 브라우저는 음성 안내를 지원하지 않습니다.';
    return;
  }
  const voice = speechSynthesis.getVoices().find(item => item.localService && /^ko(?:-|$)/i.test(item.lang));
  if (!voice) {
    voiceStatus.textContent = '사용 가능한 기기 내 한국어 음성이 없습니다. 기기의 음성 설정을 확인하세요.';
    return;
  }
  const level = analyze(message.value, links.value).level;
  const text = !message.value.trim() && !links.value.trim()
    ? '내용이나 링크를 입력하면 의심 신호를 확인합니다.'
    : level === 'high'
      ? '주의하세요. 여러 의심 신호가 함께 발견되었습니다. 통화를 끊고 공식 번호로 확인하세요.'
      : level === 'warning'
        ? '확인이 필요합니다. 의심 신호가 발견되었습니다. 공식 번호로 확인하세요.'
        : '정해진 의심 신호를 찾지 못했습니다. 안전을 보장하지는 않습니다.';
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.voice = voice;
  utterance.lang = voice.lang;
  utterance.onerror = () => { voiceStatus.textContent = '음성 안내를 재생하지 못했습니다. 기기의 음성 설정을 확인하세요.'; };
  speechSynthesis.cancel();
  speechSynthesis.speak(utterance);
  voiceStatus.textContent = '기기의 한국어 음성으로 결과를 안내합니다. 입력 내용은 읽지 않습니다.';
});
