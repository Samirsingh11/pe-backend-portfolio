import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  OneToMany,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';

@Entity('page_data')
export class PageData {
  // using custom_nextval('page_data_id_seq'::text)
  @PrimaryGeneratedColumn('increment')
  id: number;

  @Column({ name: 'page_name', type: 'varchar', nullable: false, unique: true })
  pageName: string;

  @OneToMany(() => NewPageDataStats, (stats) => stats.page)
  stats: NewPageDataStats[];
}

// per day data
// 17520 rows per year if store half an hour data
// 87600 rows per year if stored every 10 min data
// 262800 rows per year if store evert 2 min data

// jitna less time frame hoga unta zyada ache se haam user activeness time frame dekh sktes
@Entity('new_page_data_stats')
@Index(['pageId', 'startDate', 'endDate'], { unique: true })
export class NewPageDataStats {
  @PrimaryGeneratedColumn('increment')
  id: number;

  @ManyToOne(() => PageData, (page) => page.stats)
  @JoinColumn({ name: 'page_id' })
  page: PageData;

  @Column({ name: 'page_id', type: 'bigint' })
  pageId: string;

  // ! in sql query convert it to tdigest type will not be done automatically
  @Column({ nullable: true, default: null })
  percentile_data: string;

  // ! in sql query convert it to tdigest type will not be done automatically
  @Column({ nullable: true, default: null })
  cummulative_percentile_data: string;

  @Column({ type: 'jsonb', nullable: true, default: {} })
  cumulative_switch_page_data: any;

  @Column({ type: 'jsonb', nullable: true, default: {} })
  switch_page_data: any;

  @Column({ nullable: true, default: 1 })
  page_visits: number;

  @Column({ nullable: true, default: 1 })
  cumulative_page_visits: number;

  @Column({ nullable: false })
  startDate: Date;

  @Column({ nullable: false })
  endDate: Date;

  @Column({ nullable: true, default: null })
  drop_off: number;

  @Column({ nullable: true, default: null })
  drop_off_cumulative: number;

  @Column({ nullable: true, default: 0 })
  engagement_total_freq: number;

  @Column({ type: 'jsonb', nullable: true, default: {} })
  engagement_type_freq: any;

  @Column({ nullable: true, default: 0 })
  cumulative_engagement_total_freq: number;

  @Column({ type: 'jsonb', nullable: true, default: {} })
  cumulative_engagement_type_freq: any;
}
