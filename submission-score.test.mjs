import test from 'node:test';
import assert from 'node:assert/strict';
import {points,scoreTone} from './frontend/submission-score.ts';

test('Mỗi câu đúng được 10 điểm, màu riêng của IC3 Spark Level 1',()=>{
 assert.equal(points(3),30);
 assert.equal(points(30),300);
 for(const [n,tone] of [[0,'low'],[20,'low'],[21,'medium'],[26,'medium'],[27,'high'],[29,'high'],[30,'perfect']]){
  assert.equal(scoreTone('IC3 Spark Level 1',points(n)),tone);
 }
 for(const course of ['IC3 Spark Level 2','IC3 Spark Level 10','Logistics']){
  assert.equal(scoreTone(course,300),'neutral');
 }
});
