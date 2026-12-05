-- 점검 지적 고치기 (design-qa-21.md 4장) — 여러 번 돌려도 결과가 같음
-- 고칠 칸만 바꾸고, 이미 고쳐진(또는 관리자가 다르게 바꾼) 칸은 WHERE에서 걸러 건너뜀
-- 바뀐 음식은 version +1, updated_at = 지금 (편집 화면 동시 수정 보호와 맞춤)

-- 6. 두쫀쿠 '지금은?' 시점: 본문에 2026년 가을 이야기가 있으므로
UPDATE contents
SET data = json_set(data, '$.now.when', '2026년 가을'),
    version = version + 1, updated_at = CAST(strftime('%s', 'now') AS INTEGER) * 1000
WHERE slug = 'dzk' AND json_valid(data) AND json_extract(data, '$.now.when') = '2026년 1월';

-- 8. 곰표 밀맥주 메모: 기사(뉴스토마토 2021.5.12)는 2주 300만 개를 '월평균으로 환산하면' 30배라고 씀
UPDATE contents
SET data = json_set(data, '$.note', '대량 공급(2021년 4월 말) 뒤 2주 동안 300만 개가 팔렸다. 한 달 기준으로 환산하면 2020년 월평균 판매량(20만 개)의 약 30배다. 판매는 처음부터 발주 제한 속에서 이뤄졌다.'),
    version = version + 1, updated_at = CAST(strftime('%s', 'now') AS INTEGER) * 1000
WHERE slug = 'gpb' AND json_valid(data)
  AND json_extract(data, '$.note') = '2021년 5월 2주 판매량은 2020년 월평균 판매량(20만 개)의 약 30배였다. 판매는 처음부터 발주 제한 속에서 이뤄졌다.';

-- 11. 편의점 전용 상품이 있는 발행 음식에 '편의점' 태그 (이미 '편의점'이 들어간 태그가 있으면 건너뜀. 예: ysc '편의점빵')
UPDATE contents
SET data = json_insert(data, '$.tags[#]', '편의점'),
    version = version + 1, updated_at = CAST(strftime('%s', 'now') AS INTEGER) * 1000
WHERE slug IN ('gpb', 'ysc', 'ygw', 'dbc', 'btr', 'dzk', 'hjs')
  AND status = 'published' AND deleted_at IS NULL AND json_valid(data)
  AND json_type(data, '$.tags') = 'array'
  AND NOT EXISTS (SELECT 1 FROM json_each(contents.data, '$.tags') t WHERE t.value LIKE '%편의점%');

-- 12. 요아정: 2020년 설립(파이낸셜뉴스·뉴시스 2025.5.17), 2021년 1호점(같은 기사, 아시아경제 2024.6.30)
UPDATE contents
SET body = '''요거트 아이스크림의 정석''의 줄임말이다. 2020년 배달 전문 아이스크림 프랜차이즈로 설립됐고, 2021년 1호점을 열었다. 생과일, 꿀 스틱, 그래놀라 같은 토핑을 골라 얹어 먹는다.',
    version = version + 1, updated_at = CAST(strftime('%s', 'now') AS INTEGER) * 1000
WHERE slug = 'yaj'
  AND body = '''요거트 아이스크림의 정석''의 줄임말이다. 2020년 배달 전문 아이스크림 프랜차이즈로 시작했다. 생과일, 꿀 스틱, 그래놀라 같은 토핑을 골라 얹어 먹는다.';

-- 13. 출처 매체 이름 (기사 화면의 제호 기준)
--  heraldk.com → 헤럴드경제 미주판 / sidae.com → 시대신문 / bizwatch → 비즈워치
UPDATE contents
SET sources = (
      SELECT json_group_array(CASE
        WHEN json_extract(s.value, '$[1]') LIKE '%://www.heraldk.com/%' AND json_extract(s.value, '$[0]') LIKE '헤럴드경제,%'
          THEN json_array('헤럴드경제 미주판' || substr(json_extract(s.value, '$[0]'), 6), json_extract(s.value, '$[1]'))
        WHEN json_extract(s.value, '$[1]') LIKE '%://www.sidae.com/%' AND json_extract(s.value, '$[0]') LIKE '시대(머니S),%'
          THEN json_array('시대신문' || substr(json_extract(s.value, '$[0]'), 8), json_extract(s.value, '$[1]'))
        WHEN json_extract(s.value, '$[1]') LIKE '%://www.sidae.com/%' AND json_extract(s.value, '$[0]') LIKE '시대,%'
          THEN json_array('시대신문' || substr(json_extract(s.value, '$[0]'), 3), json_extract(s.value, '$[1]'))
        WHEN json_extract(s.value, '$[1]') LIKE '%://news.bizwatch.co.kr/%' AND json_extract(s.value, '$[0]') LIKE '비즈니스워치,%'
          THEN json_array('비즈워치' || substr(json_extract(s.value, '$[0]'), 7), json_extract(s.value, '$[1]'))
        ELSE json(s.value) END)
      FROM json_each(contents.sources) s),
    version = version + 1, updated_at = CAST(strftime('%s', 'now') AS INTEGER) * 1000
WHERE type = 'food' AND json_valid(sources)
  AND EXISTS (SELECT 1 FROM json_each(contents.sources) s WHERE
       (json_extract(s.value, '$[1]') LIKE '%://www.heraldk.com/%' AND json_extract(s.value, '$[0]') LIKE '헤럴드경제,%')
    OR (json_extract(s.value, '$[1]') LIKE '%://www.sidae.com/%' AND (json_extract(s.value, '$[0]') LIKE '시대(머니S),%' OR json_extract(s.value, '$[0]') LIKE '시대,%'))
    OR (json_extract(s.value, '$[1]') LIKE '%://news.bizwatch.co.kr/%' AND json_extract(s.value, '$[0]') LIKE '비즈니스워치,%'));

-- 13. 기사 머리(head.m)도 같은 이름으로. 두쫀쿠·한정선의 '헤럴드경제' 머리 기사는 heraldk.com 기사
UPDATE contents
SET data = json_set(data, '$.head.m', '헤럴드경제 미주판' || substr(json_extract(data, '$.head.m'), 6)),
    version = version + 1, updated_at = CAST(strftime('%s', 'now') AS INTEGER) * 1000
WHERE slug IN ('dzk', 'hjs') AND json_valid(data) AND json_extract(data, '$.head.m') LIKE '헤럴드경제 ·%';

UPDATE contents
SET data = json_set(data, '$.head.m', '시대신문' || substr(json_extract(data, '$.head.m'), 3)),
    version = version + 1, updated_at = CAST(strftime('%s', 'now') AS INTEGER) * 1000
WHERE type = 'food' AND json_valid(data) AND json_extract(data, '$.head.m') LIKE '시대 ·%';

-- 21. 발행 음식의 오답 보기에서 발행 안 된(또는 휴지통) 음식 번호만 뺌. 퀴즈는 opts를 안 쓰고 관리자 목록 경고만 씀
UPDATE contents
SET data = json_set(data, '$.opts', (
      SELECT json_group_array(o.value) FROM json_each(contents.data, '$.opts') o
      WHERE o.value = contents.slug
         OR o.value IN (SELECT p.slug FROM contents p WHERE p.status = 'published' AND p.deleted_at IS NULL))),
    version = version + 1, updated_at = CAST(strftime('%s', 'now') AS INTEGER) * 1000
WHERE type = 'food' AND status = 'published' AND deleted_at IS NULL AND json_valid(data)
  AND EXISTS (SELECT 1 FROM json_each(contents.data, '$.opts') o
    WHERE o.value <> contents.slug
      AND o.value NOT IN (SELECT p.slug FROM contents p WHERE p.status = 'published' AND p.deleted_at IS NULL));
