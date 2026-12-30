import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {sageMotion,sagePortrait,restSheet,portraitUrl} from './frontend/sage-assets.ts'

test('Ảnh Naruto Hiền Nhân dùng mã phiên bản khớp với nội dung đang phục vụ',()=>{
 for(const url of [sageMotion,sagePortrait,restSheet]){
  const [path,key]=url.split('?v=')
  assert.equal(key,createHash('sha256').update(readFileSync('public'+path)).digest('hex').slice(0,12))
 }
 assert.equal(portraitUrl('/assets/pet-naruto.webp'),sagePortrait)
 for(const url of [sagePortrait,'/assets/skin-naruto-1.webp','/assets/pet-sasuke.webp'])assert.equal(portraitUrl(url),url)
})
