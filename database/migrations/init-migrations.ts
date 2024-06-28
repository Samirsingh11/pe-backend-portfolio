import { MigrationInterface, QueryRunner } from 'typeorm';

export class Migrations1719313846745 implements MigrationInterface {
  name = 'Migrations1719313846745';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "phone_number" ("id" SERIAL NOT NULL, "number" integer NOT NULL, "not_valid" boolean, "creation_datetime" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_180b7282941adc5353cfd1370b7" UNIQUE ("number"), CONSTRAINT "PK_c16f58426537a660b3f2a26e983" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."questions_target_type" AS ENUM('male', 'female', 'any', 'opposite')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."questions_genre_type" AS ENUM('flirt', 'crush', 'general')`,
    );
    await queryRunner.query(
      `CREATE TABLE "question" ("id" SERIAL NOT NULL, "image_url" character varying(100), "prompt" character varying(60) NOT NULL, "emoji" character varying(50), "target" "public"."questions_target_type" NOT NULL, "genre" "public"."questions_genre_type" NOT NULL, "creation_datetime" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_21e5786aa0ea704ae185a79b2d5" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."institution_type_enum" AS ENUM('college', 'school')`,
    );
    await queryRunner.query(
      `CREATE TABLE "institution" ("id" SERIAL NOT NULL, "name" character varying(300) NOT NULL, "number_of_members" integer DEFAULT '0', "waitlist_launch" boolean DEFAULT true, "type" "public"."institution_type_enum" NOT NULL, "not_verified" boolean, "coordinates" geometry(Point,4326), "creation_datetime" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_d218ad3566afa9e396f184fd7d5" UNIQUE ("name"), CONSTRAINT "PK_f60ee4ff0719b7df54830b39087" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."grade_status_enum" AS ENUM('bachelors1', 'bachelors2', 'bachelors3', 'bachelors4', 'bachelors5', 'bachelors4plus', 'bachelors5plus', 'masters1', 'masters2', 'masters3', 'masters2plus', 'masters3plus', 'uniothers', 'schoolothers', 'grade8', 'grade9', 'grade10', 'grade11', 'grade12')`,
    );
    await queryRunner.query(
      `CREATE TABLE "phase_of_life" ("id" SERIAL NOT NULL, "grade_status" "public"."grade_status_enum" NOT NULL, "institution_id" integer NOT NULL, "user_id" integer NOT NULL, "creation_datetime" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_f84971854cd06533ab585faa979" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "user_pol_unq" ON "phase_of_life" ("user_id", "institution_id", "grade_status") `,
    );
    await queryRunner.query(
      `CREATE TABLE "user_master" ("id" SERIAL NOT NULL, "first_name" character varying(30), "last_name" character varying(30), "first_name_change_count" integer, "last_name_change_count" integer, "gender" integer, "gender_change_count" integer, "profile_pic" character varying(100), "dob" TIMESTAMP WITH TIME ZONE, "dob_count" integer, "num_of_friends" integer, "num_of_coins" integer, "num_of_flames" integer, "next_polls_in" TIMESTAMP WITH TIME ZONE, "access_token" character varying(40), "refresh_token" character varying(40), "phone_number_id" integer NOT NULL, "has_not_seen_onboarding_screen" boolean DEFAULT true, "loc_id" integer, "is_banned" boolean, "is_deactivated" boolean, "deactivation_time" TIMESTAMP WITH TIME ZONE, "pending_payments" integer, "curr_pol_id" integer NOT NULL, "app_version" character varying(10), "creation_datetime" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_e9fe51acf718376757e1a04e727" UNIQUE ("phone_number_id"), CONSTRAINT "REL_e9fe51acf718376757e1a04e72" UNIQUE ("phone_number_id"), CONSTRAINT "REL_68cf14774bd8b36630f6cfab76" UNIQUE ("loc_id"), CONSTRAINT "REL_33bd1044d3568caa6da773bdb5" UNIQUE ("curr_pol_id"), CONSTRAINT "PK_fee0c6a04afcd63555981beea9a" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "location" ("id" SERIAL NOT NULL, "coordinates" geometry(Point,4326), "user_id" integer NOT NULL, "creation_datetime" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_876d7bdba03c72251ec4c2dc827" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "contact_book" ("id" SERIAL NOT NULL, "user_id" integer NOT NULL, "phone_number_id" integer NOT NULL, "creation_datetime" TIMESTAMP NOT NULL DEFAULT now(), "inactive_time" TIMESTAMP, CONSTRAINT "PK_246cb500585d1e519355d544e8d" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "contact_book_unq" ON "contact_book" ("user_id", "phone_number_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "contact_book_data" ("id" SERIAL NOT NULL, "contact_book_id" integer NOT NULL, "data" integer NOT NULL, "type" integer NOT NULL, "order" integer, "inactive" boolean, CONSTRAINT "PK_54ad108ce96eb33d357d61356f3" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."activies_option_type_enum" AS ENUM('friend', 'contact', 'institution', 'incontact', 'influencer')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."activities_action_enum" AS ENUM('0', '1')`,
    );
    await queryRunner.query(
      `CREATE TABLE "activity" ("id" SERIAL NOT NULL, "name_revealed" boolean, "hint_revealed" boolean, "selected_option_type" "public"."activies_option_type_enum", "action" "public"."activities_action_enum", "options_recreated" integer, "shuffle_count" integer, "has_not_seen" boolean DEFAULT true, "is_anon" boolean, "selection_time" TIMESTAMP WITH TIME ZONE, "creation_datetime" TIMESTAMP NOT NULL DEFAULT now(), "product_use_time" TIMESTAMP WITH TIME ZONE, "question_id" integer NOT NULL, "user_id" integer, "attempter_user_id" integer, CONSTRAINT "PK_24625a1d6b1b089c8ae206fe467" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "phase_of_life" ADD CONSTRAINT "FK_483db2a1b3aa2a27262b2d50be8" FOREIGN KEY ("institution_id") REFERENCES "institution"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "phase_of_life" ADD CONSTRAINT "FK_bae916b945a8a7a648689466b88" FOREIGN KEY ("user_id") REFERENCES "user_master"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_master" ADD CONSTRAINT "FK_e9fe51acf718376757e1a04e727" FOREIGN KEY ("phone_number_id") REFERENCES "phone_number"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_master" ADD CONSTRAINT "FK_68cf14774bd8b36630f6cfab76a" FOREIGN KEY ("loc_id") REFERENCES "location"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_master" ADD CONSTRAINT "FK_33bd1044d3568caa6da773bdb5e" FOREIGN KEY ("curr_pol_id") REFERENCES "phase_of_life"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "location" ADD CONSTRAINT "FK_ba3b695bc9d4bd35cc12839507f" FOREIGN KEY ("user_id") REFERENCES "user_master"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "contact_book" ADD CONSTRAINT "FK_7492a06018806971c2df82a7133" FOREIGN KEY ("user_id") REFERENCES "user_master"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "contact_book" ADD CONSTRAINT "FK_1685c93a89d2067eec4b3863d0f" FOREIGN KEY ("phone_number_id") REFERENCES "phone_number"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "contact_book_data" ADD CONSTRAINT "FK_8df1b2eaa079bbfb241d3494c3f" FOREIGN KEY ("contact_book_id") REFERENCES "contact_book"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "activity" ADD CONSTRAINT "FK_24f2cc7c0ba9f2467569acc4000" FOREIGN KEY ("question_id") REFERENCES "question"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "activity" ADD CONSTRAINT "FK_10bf0c2dd4736190070e8475119" FOREIGN KEY ("user_id") REFERENCES "user_master"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "activity" ADD CONSTRAINT "FK_4af7e886d982693dca0beb9c16f" FOREIGN KEY ("attempter_user_id") REFERENCES "user_master"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "activity" DROP CONSTRAINT "FK_4af7e886d982693dca0beb9c16f"`,
    );
    await queryRunner.query(
      `ALTER TABLE "activity" DROP CONSTRAINT "FK_10bf0c2dd4736190070e8475119"`,
    );
    await queryRunner.query(
      `ALTER TABLE "activity" DROP CONSTRAINT "FK_24f2cc7c0ba9f2467569acc4000"`,
    );
    await queryRunner.query(
      `ALTER TABLE "contact_book_data" DROP CONSTRAINT "FK_8df1b2eaa079bbfb241d3494c3f"`,
    );
    await queryRunner.query(
      `ALTER TABLE "contact_book" DROP CONSTRAINT "FK_1685c93a89d2067eec4b3863d0f"`,
    );
    await queryRunner.query(
      `ALTER TABLE "contact_book" DROP CONSTRAINT "FK_7492a06018806971c2df82a7133"`,
    );
    await queryRunner.query(
      `ALTER TABLE "location" DROP CONSTRAINT "FK_ba3b695bc9d4bd35cc12839507f"`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_master" DROP CONSTRAINT "FK_33bd1044d3568caa6da773bdb5e"`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_master" DROP CONSTRAINT "FK_68cf14774bd8b36630f6cfab76a"`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_master" DROP CONSTRAINT "FK_e9fe51acf718376757e1a04e727"`,
    );
    await queryRunner.query(
      `ALTER TABLE "phase_of_life" DROP CONSTRAINT "FK_bae916b945a8a7a648689466b88"`,
    );
    await queryRunner.query(
      `ALTER TABLE "phase_of_life" DROP CONSTRAINT "FK_483db2a1b3aa2a27262b2d50be8"`,
    );
    await queryRunner.query(`DROP TABLE "activity"`);
    await queryRunner.query(`DROP TYPE "public"."activities_action_enum"`);
    await queryRunner.query(`DROP TYPE "public"."activies_option_type_enum"`);
    await queryRunner.query(`DROP TABLE "contact_book_data"`);
    await queryRunner.query(`DROP INDEX "public"."contact_book_unq"`);
    await queryRunner.query(`DROP TABLE "contact_book"`);
    await queryRunner.query(`DROP TABLE "location"`);
    await queryRunner.query(`DROP TABLE "user_master"`);
    await queryRunner.query(`DROP INDEX "public"."user_pol_unq"`);
    await queryRunner.query(`DROP TABLE "phase_of_life"`);
    await queryRunner.query(`DROP TYPE "public"."grade_status_enum"`);
    await queryRunner.query(`DROP TABLE "institution"`);
    await queryRunner.query(`DROP TYPE "public"."institution_type_enum"`);
    await queryRunner.query(`DROP TABLE "question"`);
    await queryRunner.query(`DROP TYPE "public"."questions_genre_type"`);
    await queryRunner.query(`DROP TYPE "public"."questions_target_type"`);
    await queryRunner.query(`DROP TABLE "phone_number"`);
  }
}
