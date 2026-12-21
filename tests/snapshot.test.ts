import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {publicSnapshot} from '../scripts/public-snapshot'
import type {Channel} from '../src/playlist'

test('发布快照只保留可公开的整条地址，不裁剪签名后伪造线路', () => {
  const live = 'https://example.org/live.m3u8'
  const channel = {id:'demo',name:'Demo',group:'News',urls:[
    live,live+'?token=example',live+'#private','https://example.org/auth/example/stream',
    'https://example.org/a%3Fb','https://example.org/'+'x'.repeat(64)+'/video'
  ]}
  assert.deepEqual(publicSnapshot([channel, {...channel, id:live}, {...channel, urls:[live+'?id=1']}]),
    [{...channel,urls:[live]}])
  assert.equal(channel.urls.length,6)
})

test('仓库中的全球与国内快照均经过发布过滤', () => {
  for (const file of ['channels','mainland','regions']) {
    const snapshot: Record<string, Channel[]> = JSON.parse(readFileSync('public/'+file+'.json','utf8'))
    for (const [id,channels] of Object.entries(snapshot)) {
      if(file!=='regions'||id.startsWith('pack/'))assert.ok(channels.length > 0,id)
      assert.deepEqual(publicSnapshot(channels), channels, id)
    }
  }
})
