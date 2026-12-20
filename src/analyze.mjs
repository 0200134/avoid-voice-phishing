const textRules = [
  { id: 'authority', label: '검찰·경찰·금융기관 등을 언급합니다.', pattern: /검찰|검사|경찰|수사관|금융감독원|금감원|은행직원|은행상담원/ },
  { id: 'family', label: '가족 관계를 언급합니다. 사칭 여부는 별도로 확인하세요.', pattern: /엄마|아빠|어머니|아버지|딸이야|아들이야|자녀|손주|손자|손녀/ },
  { id: 'transfer', label: '송금 또는 현금 전달을 요구하는 표현이 있습니다.', pattern: /송금|이체|입금|안전계좌|현금전달|현금인출|돈을보내|돈보내/ },
  { id: 'credentials', label: '개인정보나 인증 정보를 요구하는 표현이 있습니다.', pattern: /비밀번호|비번|인증번호|보안카드|주민등록번호|계좌번호|신분증사진|OTP|오티피/i },
  { id: 'urgency', label: '긴급하게 행동하도록 재촉하는 표현이 있습니다.', pattern: /지금당장|즉시|서둘러|빨리|긴급|오늘안에|시간이없/ },
  { id: 'secrecy', label: '다른 사람에게 알리지 말라는 표현이 있습니다.', pattern: /비밀로|아무에게도말하지|누구에게도말하지|말하면안|알리지마|통화끊지마/ },
  { id: 'software', label: '앱 설치나 원격 제어를 언급합니다.', pattern: /앱설치|어플설치|애플리케이션설치|원격제어|원격접속|화면공유|악성앱/ },
];

const shorteners = new Set(['bit.ly', 'tinyurl.com', 't.co', 't.ly', 'is.gd', 'vo.la', 'cutt.ly', 'han.gl', 'me2.do']);
const urlPattern = /https?:\/\/[^\s<>"'`]+/gi;

function inspectLink(input) {
  const raw = input.trim();
  let url;
  try {
    const candidate = /^[a-z][a-z\d+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`;
    url = new URL(candidate);
  } catch {
    return { input: raw, findings: ['주소 형식을 확인할 수 없습니다.'] };
  }
  if (!['http:', 'https:'].includes(url.protocol) || !url.hostname) {
    return { input: raw, findings: ['http 또는 https 주소가 아닙니다.'] };
  }
  const host = url.hostname.toLowerCase().replace(/\.$/, '');
  const findings = [];
  if (url.protocol === 'http:') findings.push('암호화되지 않은 HTTP 주소입니다.');
  if (url.username || url.password) findings.push('주소에 사용자 정보가 포함되어 실제 호스트를 혼동할 수 있습니다.');
  if (/^(?:\d{1,3}\.){3}\d{1,3}$/.test(host) || host.startsWith('[')) findings.push('도메인 이름 대신 IP 주소를 사용합니다.');
  if (host.split('.').some(part => part.startsWith('xn--'))) findings.push('국제화 도메인이 포함되어 있어 주소를 자세히 확인해야 합니다.');
  if (shorteners.has(host)) findings.push('단축 주소라 실제 연결 대상이 보이지 않습니다.');
  return { input: raw, findings };
}

export function analyze(message, links) {
  const normalized = message.replace(/\s+/g, '');
  const textFindings = textRules.filter(rule => rule.pattern.test(normalized)).map(({ id, label }) => ({ id, label }));
  const messageLinks = message.match(urlPattern) || [];
  const explicitLinks = links.split(/\s+/).filter(Boolean);
  const allLinks = [...new Set([...messageLinks, ...explicitLinks])].map(inspectLink);
  const linkWarnings = allLinks.some(link => link.findings.length > 0);
  const actionSignal = textFindings.some(finding => ['transfer', 'credentials', 'software'].includes(finding.id));
  const contextSignal = textFindings.some(finding => ['authority', 'family', 'urgency', 'secrecy'].includes(finding.id));
  const level = actionSignal && contextSignal ? 'high' : textFindings.length || linkWarnings ? 'warning' : 'none';
  return { level, textFindings, links: allLinks };
}
