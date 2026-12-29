export interface Vec2 {
  x: number;
  y: number;
}

/** 軌跡の点。a は記録した時点での回転系の回転角 (rad) */
export interface TrailPoint extends Vec2 {
  a?: number;
}

export interface Particle {
  id: string;
  label: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  mass: number;
  /** 電荷 (C)。省略時は 0 */
  charge?: number;
  isFixed: boolean;
  color: string;
  radius: number;
  trail: TrailPoint[];
  /** 紙面に垂直な導線として流す電流 (A)。手前向きが正。省略時は導線ではない */
  wireCurrent?: number;
  /** 気体の箱が作った粒子なら、その箱の ID。軌跡は残さない */
  gasBoxId?: string;
}

export type BodyShape =
  | { kind: 'circle'; radius: number }
  | { kind: 'rect'; width: number; height: number }
  | { kind: 'right-triangle'; width: number; height: number }
  | { kind: 'equilateral-triangle'; size: number };

export type BodyMotionType = 'static' | 'dynamic' | 'kinematic';

export interface KinematicMotion {
  vx: number;    // ベース並進速度 X (m/s)
  vy: number;    // ベース並進速度 Y (m/s)
  omega: number; // 角速度 (rad/s)
  ampX: number;  // 往復振動の振幅 X (m)
  ampY: number;  // 往復振動の振幅 Y (m)
  freq: number;  // 振動周波数 (Hz)
}

export interface RigidBody {
  id: string;
  label: string;
  shape: BodyShape;
  motionType: BodyMotionType;
  x: number;
  y: number;
  angle: number; // rad (反時計回り正)
  vx: number;
  vy: number;
  omega: number; // rad/s
  mass: number;
  /** 電荷 (C)。省略時は 0 */
  charge?: number;
  restitution: number;
  friction: number;
  color: string;
  kinematic: KinematicMotion;
  trail: TrailPoint[];
  /** 温度と熱。省略時は温度を考えず、摩擦や衝突で失われたエネルギーはどこにも残さない */
  heat?: BodyHeat;
}

/** 物体の温度と熱 */
export interface BodyHeat {
  /** 温度 (K)（計算が自動で更新する） */
  temperature: number;
  /** 比熱 (J/(kg·K)) */
  specificHeat: number;
  /** 触れた物体への、熱の通しやすさ (W/K) */
  conductance: number;
  /** 中のヒーターが 1 秒に加える熱 (W)。負なら冷やす */
  heaterPower: number;
  /** 温度の変わらない、大きな熱源とみなすか */
  isReservoir?: boolean;
  /** まわりの空気など。省略時は、まわりへ熱が逃げない */
  surroundings?: { temperature: number; conductance: number };
  /** 始めからの合計: 摩擦と衝突で受け取った熱・ほかから入った熱・出た熱 (J)（計算が自動で更新する） */
  contactHeat: number;
  heatIn: number;
  heatOut: number;
}

/**
 * 2 つの端点を持つ接続。
 * aLocal / bLocal があれば、その端は剛体上の点（剛体の重心を原点とするローカル座標）。
 * 省略時は質点に接続する。
 */
export interface LinkEnds {
  aId: string;
  bId: string;
  aLocal?: Vec2;
  bLocal?: Vec2;
}

/** 強い力がかかると壊れる接続 */
export interface Breakable {
  /** これを超える力 (N) がかかると壊れる。省略時は壊れない */
  breakForce?: number;
  /** 直近のフレームでかかった力 (N)。breakForce があるときだけ記録する */
  load?: number;
}

export interface Spring extends LinkEnds, Breakable {
  id: string;
  k: number;
  damping: number;
  restLength: number;
}

export interface Rod extends LinkEnds, Breakable {
  id: string;
  length: number;
}

export interface Rope extends LinkEnds, Breakable {
  id: string;
  length: number;
}

export interface Pulley extends LinkEnds {
  id: string;
  pulleyId: string;
  /** 滑車軸が剛体に付いている場合のローカル座標 */
  pulleyLocal?: Vec2;
  length: number;
  /** 輪の半径 (m)。省略時は 0 で、紐は軸の一点を通る */
  radius?: number;
}

export interface TorsionSpring {
  id: string;
  aId: string;
  centerId: string;
  bId: string;
  k: number;
  damping: number;
  restAngle: number;
}

/** 質点または剛体上の一点を、ワールドに固定した直線の上だけで動かす */
export interface Slider {
  id: string;
  targetId: string;
  /** 剛体に付くときの取り付け点。省略時は質点 */
  targetLocal?: Vec2;
  /** 直線の基準点と向き (rad) */
  x: number;
  y: number;
  angle: number;
  /** 基準点から測った可動範囲 (m) */
  limitEnabled: boolean;
  minOffset: number;
  maxOffset: number;
  /** 剛体を restAngle の向きに保つか */
  lockRotation: boolean;
  restAngle: number;
}

/** mesh: かみ合う歯車（逆回転）、belt: ベルト・チェーン（同じ向きに回転） */
export type GearKind = 'mesh' | 'belt';

/** 2 つの円盤の回転を、半径の比で連動させる */
export interface GearLink {
  id: string;
  kind: GearKind;
  bodyAId: string;
  bodyBId: string;
  /** 回転のずれを直すための記録（計算が自動で設定する） */
  phase?: number;
  /** A から見た B の方向。何周したかも数える (rad) */
  centerAngle?: number;
}

export interface HingeJoint extends Breakable {
  id: string;
  bodyAId: string;
  bodyBId: string | null;
  localAnchorA: Vec2;
  localAnchorB: Vec2;
  motorEnabled: boolean;
  motorSpeed: number;
  maxMotorTorque: number;
  springEnabled: boolean;
  springK: number;
  springDamping: number;
  restAngle: number;
  /** 角度制限。restAngle から測った範囲 (rad) */
  limitEnabled?: boolean;
  limitLower?: number;
  limitUpper?: number;
  /** つないだ剛体どうしを衝突させない */
  noCollide?: boolean;
}

export type ThrusterMode = 'constant' | 'oscillating' | 'manual';

export interface Thruster {
  id: string;
  targetKind: 'particle' | 'body';
  targetId: string;
  localOffset: Vec2;
  localAngle: number;
  mode: ThrusterMode;
  force: number;
  oscAmplitude: number;
  oscFreq: number;
  manualActive: boolean;
}

export interface WallLine {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  restitution: number;
  friction: number;
  color: string;
}

export type CurvePresetKind =
  | 'cycloid'
  | 'parabola'
  | 'arc'
  | 'sine'
  | 'catenary'
  | 'custom';

export type CurveMode = 'ramp' | 'rail';

export interface CurveSpec {
  kind: CurvePresetKind;
  originX: number;
  originY: number;
  span: number;
  amplitude: number;
  cycles: number;
  segments: number;
}

export interface WallCurve {
  id: string;
  mode: CurveMode;
  spec?: CurveSpec;
  points: Vec2[];
  restitution: number;
  friction: number;
  color: string;
}

/** 気体を閉じ込める長方形の箱。右の壁はピストンとして動く */
export interface GasBox {
  id: string;
  /** 左下の角 */
  x: number;
  y: number;
  width: number;
  height: number;
  /** ピストンが向かう幅 (m) と、その速さ (m/s) */
  targetWidth: number;
  pistonSpeed: number;
  /** 壁の温度 kT (J)。省略時は熱を通さず、粒子を同じ速さではね返す */
  wallTemperature?: number;
  /** 乱数の状態（計算が自動で更新する） */
  randomState: number;
}

/** 状態量で扱う気体の部屋。圧力は p = nRT / V で決まる */
export interface GasChamber {
  /** 物質量 (mol) */
  amount: number;
  /** 絶対温度 (K)（計算が自動で更新する） */
  temperature: number;
  /** 分子の自由度。単原子分子は 3、二原子分子は 5、混ざった気体は物質量で重みを付けた平均。内部エネルギーは (freedom/2) nRT */
  freedom: number;
  /** ヒーターが 1 秒に加える熱 (W)。負なら冷やす */
  heaterPower: number;
  /** 触れている熱源。省略時は熱を通さない（断熱） */
  bath?: HeatBath;
  /** 直前の体積 (m³)（計算が自動で更新する） */
  volume?: number;
  /** 始めからの合計: 気体に入った熱・気体から出た熱・気体がした仕事 (J)（計算が自動で更新する） */
  heatIn: number;
  heatOut: number;
  work: number;
  /** いま気体に入っている熱 (W)（計算が自動で更新する） */
  heatRate: number;
  /** 管を通って気体と一緒に入った、差し引きのエネルギー (J)（計算が自動で更新する）。省略時は 0 */
  inflow?: number;
}

/** シリンダーの部屋。chamber は底から数えた番号 (0 から) */
export interface ChamberRef {
  cylinderId: string;
  chamber: number;
}

/** 2 つの部屋をつなぐ、コックの付いた細い管。管の体積は考えない */
export interface GasPipe {
  id: string;
  a: ChamberRef;
  b: ChamberRef;
  isOpen: boolean;
  /** 圧力の差 1 Pa あたり、1 秒に流れる物質量 (mol/(s·Pa)) */
  conductance: number;
  /** つながった気体どうしの温度がならされる速さ (1/s) */
  mixingRate: number;
  /** いま a から b へ流れている物質量 (mol/s)（計算が自動で更新する） */
  flowRate: number;
}

/** 熱の通り道の端。剛体か、シリンダーの部屋 */
export type HeatEnd = { bodyId: string } | ChamberRef;

/** 離れた物どうしのあいだで熱を伝える、銅線のようなもの。力は伝えない */
export interface HeatLink {
  id: string;
  a: HeatEnd;
  b: HeatEnd;
  /** 温度の差 1 K あたり、1 秒に伝わる熱 (W/K)。棒なら、熱伝導率 × 断面積 ÷ 長さ */
  conductance: number;
  /** いま a から b へ伝わっている熱 (W)（計算が自動で更新する） */
  heatRate: number;
}

/** 温度の変わらない、大きな熱源 */
export interface HeatBath {
  temperature: number;
  /** 気体が縮んでいるあいだに触れる熱源の温度 (K)。省略時は、いつも temperature。熱機関に使う */
  coolingTemperature?: number;
  /** 温度差 1 K あたり、1 秒に伝わる熱 (W/K)。省略時は、気体がいつも熱源と同じ温度になる（等温変化） */
  conductance?: number;
}

/** 決まった順に状態を変えるサイクル。底側の部屋に使い、ピストンは決まった動きをする */
export interface GasCycle {
  /** rectangle・triangle は圧力 (Pa)、ほかは温度 (K) を high と low に書く */
  kind: 'rectangle' | 'triangle' | 'carnot' | 'stirling' | 'otto';
  high: number;
  low: number;
  /** 体積の範囲 (m³) */
  minVolume: number;
  maxVolume: number;
  /** 1 周にかける時間 (s) */
  period: number;
  /** いまの過程と、始めてからの時間、回った数（計算が自動で更新する） */
  stage: number;
  stageTime: number;
  laps: number;
  /** 直前の周が終わった瞬間の、熱と仕事の合計 (J)（計算が自動で更新する） */
  lapEnd?: { heatIn: number; heatOut: number; work: number };
}

/**
 * 気体を入れた筒。中を動くピストンが、筒を部屋に仕切る。
 * 口の開いた筒では、いちばん外のピストンの外側は大気になる
 */
export interface Cylinder {
  id: string;
  /** 底の内側の面の中心と、底から口へ向かう向き (rad) */
  x: number;
  y: number;
  angle: number;
  /** 図での、筒の内側の長さと幅 (m) */
  length: number;
  width: number;
  /** 断面積 (m²)。力と体積はこれで決まり、図の幅とは関係しない */
  area: number;
  /** 口もふさがっているか */
  isClosed: boolean;
  /** 外の気圧 (Pa) */
  outsidePressure: number;
  /** ピストンの動きを鎮める抵抗 (N·s/m)。失われたエネルギーは気体を温める */
  damping: number;
  /** ピストンを通して、隣の部屋へ伝わる熱 (W/K)。0 なら熱を通さない */
  partitionConductance: number;
  /** ストッパー。底からピストンの底側の面までの、最小と最大の長さ (m) */
  minStop?: number;
  maxStop?: number;
  /** ピストンにする剛体と、部屋。どちらも底に近い順。口が開いていれば同じ数、ふさがっていれば部屋が 1 つ多い */
  pistonIds: string[];
  chambers: GasChamber[];
  cycle?: GasCycle;
}

/**
 * 導線の形。coil: 放射状の磁場の中のコイル、bar: 力の向きに垂直な導体棒、
 * wire: 紙面に垂直な導線（磁場は紙面に平行で、outward は正の電流が手前向きに流れるか）
 */
export type ConductorShape =
  | { kind: 'coil'; turns: number; radius: number }
  | { kind: 'bar'; length: number }
  | { kind: 'wire'; length: number; outward: boolean };

/** 磁場の中を動く導線。動くと起電力が生じ、電流が流れると力を受ける */
export interface Conductor {
  targetId: string;
  /** 剛体に付くときの取り付け点。省略時は質点 */
  targetLocal?: Vec2;
  /** 正の電流が流れたときに力を受ける向き (rad) */
  angle: number;
  /** angle を剛体から見た向きとして、剛体と一緒に回すか */
  turnsWithBody?: boolean;
  shape: ConductorShape;
  /** 導線のある所の磁場 (T)。導体棒で省略すると、全体の一様な磁場と、区切った磁場から求める */
  field?: number;
  /** 直前のサブステップで、拘束と接触が変えた速さ（計算が自動で更新する） */
  reaction?: number;
}

/** 電源。position は、導線の位置のずれ z を打ち消す向きに 最大電圧 × sin(kz) をかける */
export type CircuitSource =
  | { kind: 'none' }
  | { kind: 'dc'; voltage: number }
  | { kind: 'ac'; amplitude: number; frequency: number }
  | { kind: 'position'; maxVoltage: number; k: number; origin: number };

/** 抵抗・コイル・コンデンサー・電源と、動く導線を直列につないだ 1 つの輪 */
export interface Circuit {
  id: string;
  /** 回路図の中心 */
  x: number;
  y: number;
  conductors: Conductor[];
  /** 抵抗 (Ω) と自己インダクタンス (H)。インダクタンスは 0 なら無視する */
  resistance: number;
  inductance: number;
  /** 電気容量 (F)。省略時はコンデンサーなし */
  capacitance?: number;
  source: CircuitSource;
  /** スイッチが閉じているか */
  closed: boolean;
  /** 電流 (A) と、コンデンサーの電気量 (C)（計算が自動で更新する） */
  current: number;
  charge: number;
}

/** 部品ごとの値。電圧は端 1 から見た端 2 への降下、電流は端 1 から端 2 へ流れる向きが正 */
export type PartSpec =
  | { kind: 'wire' }
  | { kind: 'resistor'; resistance: number }
  /** 電流が warmCurrent (A) を超えるあたりから熱くなり、抵抗が冷たいときの resistance (Ω) より大きくなる */
  | { kind: 'bulb'; resistance: number; warmCurrent: number }
  /** 端 2 が正極。resistance は内部抵抗 */
  | { kind: 'battery'; voltage: number; resistance: number }
  | { kind: 'ac'; amplitude: number; frequency: number }
  | {
      kind: 'capacitor';
      /** separation が 1 のときの電気容量 (F) */
      capacitance: number;
      /** 端 1 側の極板の電気量 (C)（計算が自動で更新する） */
      charge: number;
      /** 極板の間隔 ÷ 比誘電率を、始めの何倍か で表したもの。電気容量は capacitance ÷ separation */
      separation: number;
      /** separation をこの値まで、毎秒 separationSpeed ずつ変える */
      targetSeparation: number;
      separationSpeed: number;
    }
  | {
      kind: 'inductor';
      inductance: number;
      /** 巻き線の抵抗 (Ω) */
      resistance: number;
      /** 電流 (A)（計算が自動で更新する） */
      current: number;
      /** 相互誘導をする相手のコイル。どちらか一方だけに書く */
      partnerId?: string;
      /** 結合係数 (−1〜1)。相互インダクタンスは coupling·√(L₁L₂) */
      coupling?: number;
    }
  | { kind: 'switch'; closed: boolean }
  /** 端 1 から端 2 へだけ流す。流れているときの電圧降下が forwardVoltage (V) */
  | { kind: 'diode'; forwardVoltage: number }
  | { kind: 'ammeter' }
  | { kind: 'voltmeter' }
  /** 磁場の中を動く導線。current は、直前のサブステップでの平均の電流（計算が自動で更新する） */
  | { kind: 'conductor'; conductor: Conductor; resistance: number; current: number };

export type PartKind = PartSpec['kind'];

/**
 * 枝分かれのある回路の部品。方眼の上の 2 点を結ぶ。
 * 端の位置が重なるものどうしがつながる。導線 (wire) には、途中にもつなげる
 */
export type CircuitPart = {
  id: string;
  /** 種類ごとの番号。画面では R1, C2 のように出す */
  label: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
} & PartSpec;

export type RegionShape =
  | { kind: 'rect'; width: number; height: number }
  | { kind: 'circle'; radius: number };

/** 電場・磁場を、決まった範囲だけにかける。全体にかかる場には足し合わせる */
export interface FieldRegion {
  id: string;
  /** 範囲の中心 */
  x: number;
  y: number;
  shape: RegionShape;
  /** 電場 (V/m) */
  electricX: number;
  electricY: number;
  /** 電場の向きを入れ替える交流の周波数 (Hz)。電場に cos(2πft) を掛ける。省略時は一定 */
  electricFrequency?: number;
  /** 磁場 (T)。手前向きが正 */
  magnetic: number;
}

/** 取り外せるもの */
export type RemovableKind =
  | 'spring'
  | 'rod'
  | 'rope'
  | 'pulley'
  | 'hinge'
  | 'slider'
  | 'wall';

export type EventAction =
  | { kind: 'remove'; targetKind: RemovableKind; targetId: string }
  /** circuitId は、1 つの輪の回路か、回路の部品のスイッチ */
  | { kind: 'switch'; circuitId: string; closed: boolean }
  /** コンデンサーの極板の間隔を変え始める */
  | { kind: 'plates'; partId: string; separation: number }
  /** シリンダーの部屋（底に近い順の番号）のヒーターを、power (W) にする */
  | { kind: 'heater'; cylinderId: string; chamber: number; power: number }
  /** 剛体の中のヒーターを、power (W) にする */
  | { kind: 'body-heater'; targetId: string; power: number }
  /** 管のコックを開くか閉じる */
  | { kind: 'valve'; pipeId: string; isOpen: boolean }
  /** 固定した剛体を、自由に動くようにする */
  | { kind: 'release'; targetId: string }
  /** 質点か長方形の剛体を 2 つに分ける */
  | {
      kind: 'split';
      targetId: string;
      /** 1 つ目の質量の割合 (0〜1) */
      ratio: number;
      /** 分裂で運動エネルギーになるエネルギー (J) */
      energy: number;
      /** 1 つ目が飛び出す向き (rad)。長方形の剛体では使わず、横の辺に沿って分かれる */
      angle: number;
    };

/** 決まった時刻か、ボタンを押したときに、1 度だけ起きること */
export interface WorldEvent {
  id: string;
  trigger: { kind: 'time'; time: number } | { kind: 'button' };
  action: EventAction;
  /** ボタンが押されて、次のフレームを待っているか */
  isRequested?: boolean;
  isDone?: boolean;
}

/** 弦や気柱の端。fixed は動かない端、free は自由に動く端、absorbing は波が出ていったまま戻らない端 */
export type WaveEnd = 'fixed' | 'free' | 'absorbing';

/** 始めに置く波の形 1 つ */
export interface WavePulse {
  shape: 'hump' | 'triangle' | 'square' | 'sine';
  /** 中心の、左端からの距離 (m) と、全体の幅 (m) */
  center: number;
  width: number;
  /** 高さ (m)。負なら谷 */
  amplitude: number;
  /** 進む向き。rest は静かに放した形で、両側へ半分ずつ進む */
  direction: 'right' | 'left' | 'rest';
}

/** 直線の上を伝わる波。左端から右へのびる */
export interface WaveLine {
  id: string;
  /** string は弦。pipe は気柱で、変位は空気が右へずれた距離 */
  kind: 'string' | 'pipe';
  /** 左端 */
  x: number;
  y: number;
  length: number;
  /** 波の速さ (m/s) */
  speed: number;
  left: WaveEnd;
  right: WaveEnd;
  /** 左端で起こす波。固定端なら端を動かし、自由端なら端を押し、波が戻らない端なら遠くから送り込む */
  source?: { amplitude: number; frequency: number; cycles?: number };
  /** 途中で速さが変わる点。position は長さに対する割合 (0〜1)、speed はその右側の速さ */
  joint?: { position: number; speed: number };
  /** 波が弱まる割合 (1/s)。振幅が e^(−damping·t) になる */
  damping: number;
  pulses: WavePulse[];
  /** 右向きの波と左向きの波を分けて描く */
  showParts: boolean;
  /** 直前の 1 周期での揺れの幅を描く */
  showEnvelope: boolean;
}

/** 水面の波源。x, y は計算が自動で更新する（vx, vy で動くとき） */
export interface WaveSource {
  id: string;
  /** point は点で、円形の波を出す。line は線で、まっすぐな波を出す */
  kind: 'point' | 'line';
  x: number;
  y: number;
  /** 線の波源の長さ (m) と、線の向き (rad) */
  length: number;
  angle: number;
  /** 点なら 1 波長離れた所、線なら出ていく波の振幅 (m) */
  amplitude: number;
  frequency: number;
  /** 始めの位相 (rad) */
  phase: number;
  vx: number;
  vy: number;
}

/** 波の速さが違う範囲（浅い所など）。(x, y) は中心 */
export interface WaveRegion {
  id: string;
  x: number;
  y: number;
  shape: RegionShape;
  angle: number;
  speed: number;
}

/** 水面の高さを記録する点。x, y は計算が自動で更新する（vx, vy で動くとき） */
export interface WaveObserver {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
}

/** 波の伝わる水面。直線の壁・台の曲線・固定した剛体が、障害物になる */
export interface WaveTank {
  id: string;
  /** 左下の角 */
  x: number;
  y: number;
  width: number;
  height: number;
  /** 波の速さ (m/s) */
  speed: number;
  /** 左右・上下の端から波が出ていくか。false なら端で反射する */
  openX: boolean;
  openY: boolean;
  /** 波が弱まる割合 (1/s) */
  damping: number;
  sources: WaveSource[];
  regions: WaveRegion[];
  observers: WaveObserver[];
  /** 波の強さを測る、縦のスクリーンの位置 (m) */
  screenX?: number;
  /** 色の濃さの倍率。省略すると 1 */
  contrast?: number;
}

/** 運動方程式を立てる座標系: 慣性系・回転系・並進加速系 */
export type FrameKind = 'inertial' | 'rotating' | 'accelerating';

export interface ReferenceFrame {
  kind: FrameKind;
  /** 回転系の角速度 Ω (rad/s、反時計回りが正)。回転軸は原点 */
  omega: number;
  /** 並進加速系の加速度 A (m/s^2) */
  accelX: number;
  accelY: number;
  /** 回転系での計算結果を、外の慣性系から見た姿で描く */
  viewFromInertial: boolean;
}

export interface FieldSettings {
  /** 速度の 2 乗に比例する抵抗の係数 (kg/m) */
  quadraticDrag: number;
  /** 一様な電場 (V/m) */
  electricFieldX: number;
  electricFieldY: number;
  /** 一様な磁場 (T)。紙面に垂直で、手前向きが正 */
  magneticField: number;
  coulombEnabled: boolean;
  coulombK: number;
  /** 平行な電流どうしの力 F = k I₁I₂ / r の比例定数 k = μ₀/2π (N/A²)。導線 1 m あたり */
  wireK: number;
  frame: ReferenceFrame;
}

export interface WorldSettings extends FieldSettings {
  gravityY: number;
  gravityEnabled: boolean;
  universalGravitationEnabled: boolean;
  G: number;
  airDrag: number;
  substeps: number;
  maxTrailLength: number;
  particleCollisionsEnabled: boolean;
  particleRestitution: number;
  particleFriction: number;
  /** 質点どうしに分子間力（レナード＝ジョーンズ型）をかける。このとき質点どうしは、衝突の代わりに反発力ではね返る */
  molecularForceEnabled: boolean;
  /** 分子間力の強さ ε (J)。くっついた 2 個を引き離すのに要るエネルギー */
  molecularEnergy: number;
}

export interface WorldState {
  time: number;
  /** 慣性系に対する回転系の回転角 (rad)。省略時は 0 */
  frameAngle?: number;
  particles: Particle[];
  bodies: RigidBody[];
  springs: Spring[];
  rods: Rod[];
  ropes: Rope[];
  pulleys: Pulley[];
  torsionSprings: TorsionSpring[];
  hinges: HingeJoint[];
  sliders: Slider[];
  gears: GearLink[];
  thrusters: Thruster[];
  walls: WallLine[];
  curves: WallCurve[];
  gasBoxes: GasBox[];
  cylinders: Cylinder[];
  gasPipes: GasPipe[];
  heatLinks: HeatLink[];
  circuits: Circuit[];
  circuitParts: CircuitPart[];
  fieldRegions: FieldRegion[];
  waveLines: WaveLine[];
  waveTanks: WaveTank[];
  events: WorldEvent[];
  settings: WorldSettings;
}