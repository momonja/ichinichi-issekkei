import type { DomainId } from '../types'

export const DOMAINS: {
  id: DomainId
  name: string
  short: string
  weight: number
  blurb: string
}[] = [
  {
    id: 'secure',
    name: 'セキュアなアーキテクチャの設計',
    short: 'セキュア',
    weight: 0.3,
    blurb: 'IAM、暗号化、ネットワーク境界、検知。試験の約 30%。',
  },
  {
    id: 'resilient',
    name: '弾力性に優れたアーキテクチャの設計',
    short: '弾力性',
    weight: 0.26,
    blurb: 'マルチ AZ、DR、疎結合、復旧。試験の約 26%。',
  },
  {
    id: 'performance',
    name: '高パフォーマンスなアーキテクチャの設計',
    short: 'パフォーマンス',
    weight: 0.24,
    blurb: 'キャッシュ、スケール、メッセージング、配置。試験の約 24%。',
  },
  {
    id: 'cost',
    name: 'コストを最適化したアーキテクチャの設計',
    short: 'コスト',
    weight: 0.2,
    blurb: '購入オプション、ストレージ階層、データ転送。試験の約 20%。',
  },
]

export const DOMAIN_LABEL: Record<DomainId, string> = {
  secure: 'セキュア',
  resilient: '弾力性',
  performance: 'パフォーマンス',
  cost: 'コスト',
}

export const DEFAULT_EXAM_DATE = '2027-01-07'
export const STORAGE_KEY = 'saa-nichiji-v1'
