import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze } from '../src/analyze.mjs';

test('기관 사칭과 송금 요구가 함께 있으면 높은 주의를 표시한다', () => {
  const result = analyze('검 찰 수사 중입니다. 안전 계좌로 송금하세요.', '');
  assert.equal(result.level, 'high');
  assert.deepEqual(result.textFindings.map(finding => finding.id), ['authority', 'transfer']);
});

test('하나의 의심 신호만 있어도 확인을 요청한다', () => {
  const result = analyze('인증번호를 알려주세요', '');
  assert.equal(result.level, 'warning');
  assert.equal(result.textFindings[0].id, 'credentials');
});

test('가족 관계와 긴급 송금 요구가 함께 있으면 주의를 표시한다', () => {
  const result = analyze('엄마 나 급해 지금 당장 돈 보내줘', '');
  assert.equal(result.level, 'high');
  assert.ok(result.textFindings.some(finding => finding.id === 'family'));
});

test('원격 제어 설치 유도를 감지한다', () => {
  const result = analyze('원격 제어 앱 설치해 주세요', '');
  assert.equal(result.level, 'warning');
  assert.ok(result.textFindings.some(finding => finding.id === 'software'));
});

test('신호가 없는 내용은 안전하다고 판정하지 않는다', () => {
  const result = analyze('오늘 점심에 만나요', '');
  assert.equal(result.level, 'none');
  assert.deepEqual(result.textFindings, []);
});

test('본문과 별도 입력의 링크를 검사하고 중복은 제거한다', () => {
  const result = analyze('확인 https://bit.ly/abc', 'https://bit.ly/abc\nhttp://127.0.0.1/login');
  assert.equal(result.level, 'warning');
  assert.equal(result.links.length, 2);
  assert.match(result.links[0].findings.join(), /단축/);
  assert.match(result.links[1].findings.join(), /HTTP/);
  assert.match(result.links[1].findings.join(), /IP/);
});

test('국제화 도메인과 혼동을 유발하는 사용자 정보를 감지한다', () => {
  const result = analyze('', 'https://bank.example@한글.kr');
  assert.match(result.links[0].findings.join(), /사용자 정보/);
  assert.match(result.links[0].findings.join(), /국제화/);
});

test('형식이 잘못되거나 지원하지 않는 주소는 경고한다', () => {
  const result = analyze('', 'https://\nftp://example.com');
  assert.equal(result.level, 'warning');
  assert.equal(result.links.length, 2);
  assert.ok(result.links.every(link => link.findings.length));
});

test('일반 주소도 안전하다고 판정하지 않는다', () => {
  const result = analyze('', 'example.com');
  assert.equal(result.level, 'none');
  assert.deepEqual(result.links[0].findings, []);
});
