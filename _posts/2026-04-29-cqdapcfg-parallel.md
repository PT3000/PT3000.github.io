---
title: "cqdapcfg-병렬처리"
date: 2026-04-29 21:56:22 +0900
categories: [논문 리뷰]
tags: [pcfg]
math: true
---

# CQDAGPCFG

1. 패스워드를 구조화한다.
2. structure count와 slot value count를 센다.
3. count를 확률로 바꿔 PCFG 모델을 만든다.
4. structure들을 정준 분해한다.
5. 같은 연속 슬롯 시퀀스를 shared node로 합친다.
6. shared node의 local stream을 필요할 때 Refine한다.
7. root heap으로 전역 후보를 확률순 출력한다.

## 용어 정리

- w1:  word/문자열 슬롯
- d : digit/숫자 슬롯
- s : symbol/특수문자 슬롯
- 한마디로 뒤에 붙은 숫자가 해당 문자 형태의 길이라고 볼 수 있다.
- 만약 문자가 섞여 있더라도 같은 계열의 문자열끼리 구별한다.
- ex) a \| 1 \| b \| 2 \| !
- W1 D1 W1 D1 S1

## 학습단계 & 열거

- 방금 전의 예시처럼 구조화했을 때 같은 symbol sequence가 나오면 같은  structure로 보고 count를 합친다.

### root structure

- 예시
- a12!가 있을 시,
- a → W1 (단어 길이가 1인 변수)
- 12 → D2(숫자 길이가 2인 변수)
- ! → S1(특수문자 길이가 1인 변수)

### structure count

- a1!1a -> W1 D1 S1 D1 W1
- b2@2b -> W1 D1 S1 D1 W1
- c3#3c -> W1 D1 S1 D1 W1
- 같은 구조이므로 structure\_count\[W1 D1 S1 D1 W1\] = 3(구조가 같아 카운트함)
- 여기서 “같은 길이”라는 건 전체 password 길이만 같다는 뜻은 아니고, **토큰 종류와 각 토큰 길이의 배열이 완전히 같다**

### slot table count

- 구조 count에서 count 한 것을 토대로 슬롯 table count에서 각 슬롯 심볼에 들어간 실제 값의 빈도를 세는 것이다.
- count 해준거를 토대로, \[count 갯수 / **해당 슬롯 심볼의 전체 등장 횟수**\] 로 확률을 구한다.

<details markdown="1">
<summary>slot table count 하는 방법</summary>

`a1!1a`

각각 구조화하면

```text
a1!1a -> W1 D1 S1 D1 W1
b2@2b -> W1 D1 S1 D1 W1
c3#3c -> W1 D1 S1 D1 W1
```

이제 구조만 세는 게 아니라, 각 자리의 실제 값도 센다.

첫 번째:

```text
a1!1a
= a | 1 | ! | 1 | a
= W1 | D1 | S1 | D1 | W1
```

그러면 slot count에 이렇게 더한다.

```text
W1["a"] += 1
D1["1"] += 1
S1["!"] += 1
D1["1"] += 1
W1["a"] += 1
```

a가 W1 자리에 두 번 나왔으니까:

```text
W1["a"] = 2
```

1도 D1 자리에 두 번 나왔으니까:

```text
D1["1"] = 2
```

두 번째:

```text
b2@2b
= b | 2 | @ | 2 | b
= W1 | D1 | S1 | D1 | W1
```

추가:

```text
W1["b"] += 2
D1["2"] += 2
S1["@"] += 1
```

세 번째:

```text
c3#3c
= c | 3 | # | 3 | c
= W1 | D1 | S1 | D1 | W1
```

추가:

```text
W1["c"] += 2
D1["3"] += 2
S1["#"] += 1
```

최종 slot table count는:

```text
W1 table count:
a: 2
b: 2
c: 2

D1 table count:
1: 2
2: 2
3: 2

S1 table count:
!: 1
@: 1
#: 1
```

왜 이렇게 하냐면, 나중에 후보를 만들 때 W1 자리에 뭐가 들어갈지 알아야 하니까.

```text
W1에는 a, b, c가 자주 나왔네
D1에는 1, 2, 3이 자주 나왔네
S1에는 !, @, #이 나왔네
```

이걸 확률로 바꾸면:

```text
W1:
a = 2/6
b = 2/6
c = 2/6

D1:
1 = 2/6
2 = 2/6
3 = 2/6

S1:
! = 1/3
@ = 1/3
# = 1/3
```

그리고 새로운 후보를 만들 수 있다.

```text
a1!1a
a1!1b
b2@2c
c3#3a
...
```

즉:

```text
structure count:
어떤 패턴이 자주 나오는지 센다.

slot table count:
그 패턴의 각 슬롯 종류에 어떤 실제 문자열이 자주 들어가는지 센다.
```

조금 더 직접적으로:

```text
W1 = 길이 1짜리 문자 슬롯
W1 table count는
“길이 1짜리 문자 슬롯에 들어온 값들의 빈도표”
```

</details>

### 확률들을 이용해서 후보 패스워드를 높은 확률 순으로 생성

- CQDAC 구조 만들기
  - 모든 후보를 미리 다 만들지 않고, 다음으로 가장 가능성 높은 후보를 만들 때 필요한 부분만 계산한다

## 확률 모델 생성 단계

- root structure와 slot table count의 확률 분포를 key, value로 묶는다.

### 코드

```python
structure_probs = {
  ("W1", "D1", "S1"): 0.67,
  ("W2", "D1", "S1"): 0.33,
}

slot_tables = {
  "W1": {"a": 0.5, "b": 0.5},
  "W2": {"me": 1.0},
  "D1": {"1": 0.34, "2": 0.33, "3": 0.33},
  "S1": {"!": 0.34, "@": 0.33, "#": 0.33},
}
```

## 정준분할

- 이 중 하나를 **항상 같은 규칙으로 고르는 것**
- 같은 시그니처 α가 들어오면 항상 같은 위치 k에서 자른다.

## 정준분해

- 정준분할을 반복하는 것
- 정준 분해 단계는 root sturcture의 슬롯 심볼 시퀀스를 입력받아 정해진 규칙에 따라 이진 트리로 분해한다.
- root structure를 가지고 CQDAG node graph로 재구성한다.
  - node graph 역할
    - 구조를 하위 문제로 나눈다.
    - 같은 하위 문제를 공유한다.
    - 각 node가 자기 local stream을 필요할 때만 생성한다.
- 기존에 root structure와 기존 slot table count/probability 매핑은 그대로 둔다.
- 분해 기준 : 슬롯 엔트로피
- 균형 분할이 아닌, 엔트로피 기반 비용이 최소가 되는 정준 분할을 선택한다.
- 균형 분할을 써도 후보 순서의 정확성은 유지 가능
- 하지만 슬롯별 분포 차이를 반영하지 못해서 비효율적일 수 있다.

## 시그니처(signiture)

- root structure 안에서 연속으로 잘라낸 슬롯 묶음
- 같은 하위 공유 노드를 공유하기 위해 필요한 개념이다.
- signature는 “이 부분 슬롯 시퀀스가 같은 하위 문제인가?”를 판단하는 key 역할을 한다.
  - 예를 들어 W3 D2 S1이 있다고 친다.
  - 슬롯 심볼 시퀀스는 여기서 연속된 부분만 잘라낼 수 있다.
  - W3
  - D2
  - S1
  - W3 D2
  - D2 S1
  - W3 D2 S1
    - 이렇게 연적인 것들만 시그니처로 묶을 수 있다.
  - 그러나, W3 S1 은 건너뛰었기 때문에 시그니처로 묶을 수 없다.
- 시그니처는 ‘슬롯 종류와 순서’만 본다.
  - 어느 root structure에서 나왔는가?
  - 그 root structure 안에서 몇 번째 위치하였는가?
    - 는 포함하지 않는다.

## 공유 단계(여기까지는 기존의 CQDACPCFG가 함)

- root structure를 CQDAG node graph 즉, 이진트리로 구성하여 공통되는 시그니처를 가진 node를 공통으로 공유한다.
- 즉, 기존 PCFG에서는 각 root마다 모든 하위 노드들을 모두 탐색했지만, CQDACPCFG는 하위 노드를 공통 노드를 두어, 각각의 트리가 공유하게 만든다.(자원을 효율적으로 사용)
- 공유 단계 기준
  - 시그니처가 완전히 같은가
    - W1 + D1 + S2
    - W3 + D1 + S2
      - D1 +S2가 같으므로, 공유노드로 만들 수 있다.

## 열거 단계(여기서부터 병렬 처리 개입)

### 후보 점수 계산

$$
p(s_i, r) = p(s_i) \prod_{j=1}^{n_i} \pi_{\sigma_{i,j}}(r_j)
$$

- 이 수식은 CQDAGPCFG의 확률 모델 생성 단계와 열거 단계를 연결하는 식이다.
- 구조 확률 X 슬롯 값 확률들의 곱
- 쉽게 말해서 내가 원하는 구조를 선택하여 그 구조에서 조합을 선택할 확률을 일반화해서 표현한 식이다.
  - W1 D1 S1 이라는 구조가 있다.
  - 슬롯 값으로 W1 → a, D1 → 2, S1 → ! 를 선택했다.
  - 구조를 고를 확률 = W1에서 a를 고를 확률 x D1에서 2를 고를 확률 X S1에서 !를 고를 확률 이런 식으로 표현하는 방식이다.
  - 곱하는 이유는 PCFG가 구조 선택과 슬롯 값 선택을 ‘단계별 확률 사건’으로 보기 때문이다.
- 확률 모델 생성 단계에서 structure probability p(s\_i)와 slot probability π를 계산하고,
- 열거 단계에서는 rank 조합 r에 대해 이 값을 곱해 후보 p(s\_i, r)를 계산한다.
  - p($$s_i$$) : structure count로부터 계산
  - $$π_{σ_i,j}(r_j)$$ : slot table count로부터 계산

## 슬롯 엔트로피(slot entropy)

- **특정 슬롯 테이블 안의 후보 확률분포가 얼마나 퍼져 있는지 나타내는 값**

# CQDACPCFG 병렬처리

- CQDAGPCFG:<br />학습 데이터로 PCFG/CQDAG 모델을 만들고,<br />단일 실행 기준의 정확한 후보 생성 의미론을 제공한다.
- 병렬 프로토콜:
  - 기존의 CQDACPCFG의 열거 단계에서부터 개입한다.
  - 그 CQDAG 노드들의 생성 작업을 demand/chunk/lease/worker로 나눠 실행한다.

## 용어 정리

- demand : **어떤 소비자가 특정 CQDAG 노드의 로컬 스트림 인덱스 t를 읽으려 했는데 아직 공개 prefix 안에 없어서 생긴 필요량 기록**
- NodeId      = CQDAG node 식별자, 예: ("D2", "S1")
- WorkerId    = worker 식별자, 예: "worker-0"
- ConsumerId  = 결과를 읽는 쪽, 예: "shard-0"
- Demand      = 어떤 node의 몇 번째 결과까지 필요한지
- Lease       = 어떤 worker가 node를 수정할 권한을 갖는지
- Chunk       = publish된 node local result 범위
- rank\_key : CQDAC node가 만든 결과가 각 슬롯 테이블의 몇 번째 값을 골랐는지 기록한 인덱스 정보
  - 실제 문자열 후보를 다시 복원하기 위한 좌표
- RootShard  : **RootShard는 전체 root structure 집합의 일부를 담당하는 local enumerator이고, 자기 shard 안에서 다음 후보를 만들기 위해 필요한 CQDAG node result를 ReadChunk로 조회한다.**
- scheduler : Demand를 보고 worker에게 줄 작업 범위를 정하는 담당자다.ㅌ\`

## M1

- 기존 CQDAGPCFG Block은 node의 local index i에 대해 (local\_log\_prob, rank\_key)을 반환한다.
  - local\_log\_prob: 해당 local 조합의 확률 점수이며, 보통 log 값으로 저장한다.
  - rank\_key: 해당 조합이 어떤 슬롯 후보 인덱스들을 선택했는지 나타내는 좌표이다.<br />예: W1\[0\], D1\[1\], S1\[0\]을 골랐다면 rank\_key = (0, 1, 0)
- 병렬 프로토콜은 이 튜플을 NodeResult 형태로 담아 chunk row로 저장한다.
- 처음 병렬 프로토콜을 시작할 때 ChunkStore는 비어 있다.
- RootShard가 다음 후보를 만들던 중 node v의 3번째 local result, 즉 v\[3\]이 필요하다고 판단한다.
- 병렬 프로토콜은 ReadChunk(v, 3)으로 ChunkStore를 조회한다.
- ChunkStore에 v\[3\]이 있으면 그 결과를 바로 사용한다.
- ChunkStore에 v\[3\]이 없으면 miss가 발생하고, 병렬 프로토콜은 Demand를 등록한다.<br />예: RegisterDemand(v, target=3)
- Scheduler는 현재 상태를 보고 실제 작업 chunk 범위를 정한다.<br />예:<br />ready\_end = 0<br />target\_end = 4<br />chunk\_size = 4<br />작업 범위 = \[0, 4)
- Worker는 Scheduler가 정한 범위 \[0, 4)에 대해 기존 CQDAGPCFG Block을 호출한다.<br />예:<br />block.ensure\_generated(3)<br />block.get\_generated(0)<br />block.get\_generated(1)<br />block.get\_generated(2)<br />block.get\_generated(3)
- Worker는 받은 결과들을 NodeResult로 담아 Chunk(v, \[0,4))를 만들고 ChunkStore에 publish한다.
- 이후 RootShard가 다시 ReadChunk(v, 3)을 하면 hit가 나고, 이 결과를 사용해 후보 생성을 계속한다.
- 이를 저장하다, Read Chunk가 순회한다.
- 없으면 demand의 범위를 정한다.
- node v의 상태도 보통:
  - ready\_end = 0
  - target\_end = 0
- root shard가 후보를 만들려고 한다.
  - 예를 들어 v의 -번쨰
- readchunk() 함수를 이용하여 읽는다. ← 뭐를?
- Chunk의 범위를 설정해야 한다. → 고정으로 할지 가변으로 할지(이거는 최적화를 어케 하느냐에 따라 달라질듯)
  - Chunk의 범위를 크게 만들수록 효율성은 좋아진다 → 그러나, 크게 만들면 지연/메모리/낭비가 커진
- Lease 방식 : lease table을 만들기 위함
- score  기본식
  - score 가중치를 고정값으로 둘지
  - workload별 calibration을 허용할지
- Chunk publish 정책
  - 같은 chunk가 다시 publish될 때 어떻게 할지
- target\_end 의미

## 패키지 구조

## 열거 단계

- 기존 CQDACPCFG에서 열거 결과는 개념적으로 후보 레코드들의 순서 있는 stream으로 나오게 된다.

> GuessRecord(<br />prob,<br />guess,<br />structure\_index,<br />structure\_name,<br />ranks<br />)
{: .prompt-tip }

- 열거 형식

> 1. prob=0.3024, guess="a12!", structure\_index=0, structure\_name="W1D2S1", ranks=(0,0,0)
> 2. prob=0.2880, guess="me12!", structure\_index=1, structure\_name="W2D2S1", ranks=(0,0,0)
> 3. prob=0.1296, guess="b12!", structure\_index=0, structure\_name="W1D2S1", ranks=(1,0,0)
> 4. prob=0.0756, guess="a34!", structure\_index=0, structure\_name="W1D2S1", ranks=(0,1,0)
{: .prompt-tip }

- 의미

> prob:<br />최종 후보 확률
>
> guess:<br />실제 후보 password 문자열
>
> structure\_index:<br />어떤 root structure에서 나온 후보인지
>
> structure\_name:<br />구조 이름, 예: W1D2S1
>
> ranks:<br />각 슬롯 table에서 몇 번째 값을 골랐는지
{: .prompt-tip }

# Chunk Size 범위 설정

## CQDACPCFG의 열거 결과 형식

- CQDAGPCFG의 `Block`은 node `v`의 local index `i`에 대해 다음 값을 반환한다.
- local\_log\_prob : node v에서 i번째 local 조합의 log 확률
- rank\_key : 슬롯 테이블에서 어떤 후보 rank들을 선택했는지 나타내는 좌표

## 슬롯 엔트로피를 가져오는 방식

- 슬롯 엔트로피는 병렬 프로토콜이 새로 학습하는 값이 아님.
- CQDACPCFG의 학습 결과로 만들어진 slot table 확률분포에서 가져옴

### 슬롯 엔트로피 정의

$$
H(σ) = - Σ_r π_σ(r) log π_σ(r)
$$

### Node / Signature 엔트로피

---

```text
핵심:
ReadChunk miss가 발생하면,
Scheduler가 node의 demand gap과 entropy cost를 보고
이번 worker에게 맡길 chunk 범위 [start, end)를 동적으로 정한다.
```

# CQDAGPCFG 병렬 프로토콜 간단 흐름

## 1. RootShard 역할

- `RootShard`는 자기에게 배정된 root structure들 안에서 다음 후보 head를 준비한다.
- 다음 후보를 준비하는 과정에서 특정 CQDAG node의 local result가 필요해진다.
  - 예: `α[15]`

## 2. ReadChunk 조회

- 병렬 프로토콜은 먼저 `ReadChunk(α, 15)`로 `ChunkStore`를 조회한다.
- `ReadChunk hit`이면 `ChunkStore`에 원하는 결과가 있다는 뜻이다.
  - 이 경우 `(local_log_prob, rank_key)`를 읽어 후보 생성을 계속한다.
- `ReadChunk miss`이면 `ChunkStore`에 원하는 결과가 없다는 뜻이다.
  - 이 경우 해당 결과를 생성하기 위해 `Demand`를 등록한다.

## 2.1 ReadChunk hit

- `ReadChunk hit`이면 `ChunkStore`에 원하는 결과가 있다는 뜻이다.
- 이 경우 `(local_log_prob, rank_key)`를 읽어 후보 생성을 계속한다.
- 추가 Demand, Scheduler 작업, Worker 생성은 필요하지 않다.

## 2.2 ReadChunk miss

- Scheduler는 현재 부족한 범위를 계산한다.
  - 항상 부족한 범위가 생기는 것은 아니다. 정확히는 ReadChunk 범위에 따라 달라진다.
  - RootShard가 필요로 하는 index보다 ChunkStore에 준비된 index가 적기 때문이다.
  - `missing range = [ready_end, target_end)`

## 3.1 Demand 등록

- `Demand`는 “이 node의 몇 번째 local result까지 필요한가”를 나타내는 요청이다.
  - 예: `Demand(α, target=15)`
- `Demand`가 등록되면 node 상태가 갱신된다.
  - `target_end = max(target_end, target + 1)`
- 만약 필요한 a노드가 a\[15\] 까지면, prefix는 \[0,16)이다.

## 3.2 부족한 범위 계산

- ready\_end는 ChunkStore에 앞에서부터 연속으로 준비된 끝 위치이다.
- target\_end는 Demand에 의해 필요하다고 등록된 exclusive end이다.
- missing range = \[ready\_end, target\_end)<br />항상 부족한 범위가 생기는 것은 아니다.<br />ReadChunk hit이면 부족한 범위가 없다.<br />ReadChunk miss 이후 target\_end > ready\_end일 때 부족한 범위가 생긴다.<br />예:

text

ready\_end = 8<br />target\_end = 16

missing range = \[8, 16)

## 4. 슬롯 엔트로피 계산

## 5. Demand Gap 계산

- Demand\_gap : $$G_α = target_end - ready_end$$

## 6. 슬롯 엔트로피 기반 가변 Chunk size 결정

- 결론 : **슬롯 엔트로피 기반 chunk 범위는 현재 부족한 양 G\_α와 node의 엔트로피 H(α)를 이용해 chunk size C\_α를 계산한 뒤, \[ready\_end, min(target\_end, ready\_end + C\_α))로 정한다.**
- 낮은 엔트로피:
  - 후보 분포가 집중되어 있으므로 chunk를 크게 잡는다.
- 높은 엔트로피:
  - 후보 분포가 넓고 생성 비용이 커질 수 있으므로 chunk를 작게 잡는다.
- 항상:
  - chunk range는 \[ready\_end, min(target\_end, ready\_end + C\_α))로 제한한다.

### 수식

$$
C_α =clamp(  ceil( sqrt(G_α) / (1 + λH(α)) ),  C_min,  C_max)
$$

- raw\_chunk : $$ceil( sqrt(G_α) / (1 + λH(α)) )$$
  - raw\_chunk는 슬롯 엔트로피와 demand gap을 이용해서 계산한 초기 chunk size 후보값이다.

### 6.1 용어 정리

- C\_α    : 이번에 worker에게 배정할 chunk size
- G\_α    : 아직 필요한 local result 개수(demand\_gap)
- H(α)   : node α의 슬롯 엔트로피 합
- λ      : 엔트로피가 chunk size를 줄이는 강도
- C\_min  : 최소 chunk size → min(C\_max, demand\_gap)
- C\_max  : 최대 chunk size
- local list : CQDAG node 하나가 자기 내부 슬롯 조합으로 만들어낸 결과다.

### 6.2 효과

- G\_α가 크면 chunk size가 커진다.
- H(α)가 크면 chunk size가 작아진다.

### 6.3 예시

- H(α)가 낮으면 \[ready\_end, ready\_end+8)처럼 크게 잡고,
- H(α)가 높으면 \[ready\_end, ready\_end+2)처럼 작게 잡는다.

^

- Scheduler는 chunk size 정책을 적용해 worker가 생성할 범위를 정한다.
  - fixed 정책: 고정 `chunk_size`
  - entropy adaptive 정책: 슬롯 엔트로피 `H(α)`와 demand gap을 이용해 가변 `chunk_size` 계산
- worker 작업 범위는 다음과 같이 결정된다.
  - `start = ready_end`
  - `end = min(target_end, ready_end + C_α)`
  - `work = [start, end)`
- Worker는 기존 CQDAGPCFG `Block`을 호출해 `[start, end)` 범위의 결과를 생성한다.
  - `Block.ensure_generated(end - 1)`
  - `Block.get_generated(start) ... Block.get_generated(end - 1)`
- Worker가 생성한 결과는 기존 CQDAGPCFG 형식 그대로이다.
  - `(local_log_prob, rank_key)`
- 병렬 프로토콜은 이 결과들을 `Chunk`로 묶어 `ChunkStore`에 저장한다.
  - `PublishChunk(α, [start, end))`
- 이후 `RootShard`가 다시 `ReadChunk(α, 15)`를 수행하면, 해당 index가 저장된 범위 안에 있을 경우 `hit`이 발생한다.
- `RootShard`는 읽어온 `(local_log_prob, rank_key)`를 사용해 후보 head를 갱신한다.
- 여러 `RootShard`가 있으면 `GlobalMerger`가 각 shard의 head를 비교해 전체에서 가장 확률이 높은 후보를 출력한다.
