# 第三方素材署名与许可（ATTRIBUTIONS）

本项目的穴位坐标、人体网格与部分基础库来自第三方开源项目，按各自许可协议使用。
**若你二次分发本项目（或基于本项目上架应用商店），请原样保留本文件，并在应用内「设置 → 关于与来源」中保留出处。**
本文件内所有第三方素材的许可均要求**署名**；Acu361 与 Z-Anatomy 为 **CC BY-SA 4.0（相同方式共享）**，详见第 1、2 节。
`data/acu361/LICENSE.txt` 会随数据目录一起打进 APK，可作为安装包内的许可凭证。

| 素材 | 来源 | 许可 | 在本项目中的位置 | 分发要求 |
| --- | --- | --- | --- | --- |
| 穴位坐标、经脉走向 | Acu361（Zhang, Reese, He, Zhu，Purdue University） | CC BY-SA 4.0 | `data/acu361/points.json`、`meridians.json` | 署名作者与出处 + 链接许可；改编数据须以 CC BY-SA 4.0 共享 |
| 真实人体网格（皮肤 / 骨骼 / 肌肉 / 脏腑） | Z-Anatomy（基于 BodyParts3D，DBCLS 日本） | CC BY-SA 4.0（BodyParts3D：CC BY-SA 2.1 JP） | `data/acu361/skin.glb`、`bone.glb`、`muscle.glb`、`organ.glb` | 同上；修改过的模型须标明修改 |
| 3D 渲染库 | Three.js r128 | MIT | `js/vendor/three.min.js`、`OrbitControls.js`、`GLTFLoader.js` | 保留版权与许可声明（见下） |
| 安卓壳 | Capacitor 6 | MIT | `app/` | 随依赖自动携带许可 |
| 定位标准 | GB/T 12346-2021《经穴名称与定位》；WHO《标准针灸穴位定位》（2008） | 国家标准 / 国际组织出版物（引用与转述，不复制全文） | 穴位「定位」字段的校核依据 | 注明标准名称与编号 |

---

## 1. Acu361（CC BY-SA 4.0）

- 出处：<https://github.com/Elwyn921/Acu361>，DOI: 10.5281/zenodo.24448101
- 作者：Zhang, Reese, He, Zhu（Purdue University）
- 许可全文：<https://creativecommons.org/licenses/by-sa/4.0/legalcode>
- 本项目改动：仅抽取 361 经穴 + 2 个奇穴（印堂、太阳）的坐标与经脉路径；并基于坐标追加了中文释义、取穴要点、配伍等内容（这些文字为本项目自行整理）。

CC BY-SA 4.0 允许商用，但要求：
1. **署名**：标明原作者、来源链接与许可；
2. **标明修改**；
3. **相同方式共享**：如果分发的是「改编作品」，改编部分需以 CC BY-SA 4.0（或兼容许可）发布；
   如果只是把该数据与其它独立内容「汇编」在一起（collection），汇编整体不必采用 CC BY-SA，但数据本身仍保持 CC BY-SA，
   且不能对数据本身增加额外的法律或技术限制。

> 实务提示：本项目中的 `data/acu361/` 本身来自 Acu361（及 Apk 内 Z-Anatomy 网格），
> **建议在开源时把这一目录（或整个仓库）以 CC BY-SA 4.0 发布**，以避免「改编」与「汇编」边界不清的争议。

## 2. Z-Anatomy / BodyParts3D（CC BY-SA 4.0 / CC BY-SA 2.1 JP）

- 出处：<https://www.z-anatomy.com/> · <https://lifesciencedb.jp/bp3d/>（BodyParts3D, © The Database Center for Life Science）
- 本项目改动：网格经重新打包为 GLB、合并材质并做中文器官命名映射。
- 要求同第 1 节。

## 3. Three.js（MIT）

```
The MIT License (MIT)

Copyright © 2010-2021 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## 4. 传统典籍原文

《黄帝内经》（素问 / 灵枢）、《伤寒论》原文属公有领域。本项目引用的原文段落取自通行本，标点与分段为本项目整理；
**请勿直接复制出版社校注本的注释、白话译文与现代学术著作的成段文字**——这些仍有著作权。
`js/data/points-*.js` 中的功效、主治、取穴要点为本项目依据教材与通行资料**重新撰写**，不作为 GB/T 12346 的内容引用。

## 5. 商用 / 上架提示（不构成法律意见）

- CC BY-SA 4.0 **允许商业使用**，也允许闭源应用；但 Acu361 数据与 Z-Anatomy 模型须保留署名、修改说明与相同许可，不能对其额外加法律或技术限制。改编后的数据/模型（本项目对二者均有改动）应以 CC BY-SA 4.0 共享。
- 应用内「设置 → 关于与来源 → 许可说明」已内置署名；`data/acu361/LICENSE.txt` 随数据打包。上架时不要删除这两处。
- 国内应用商店通常还需：APP 备案、ICP 备案（如有网站/后端）、软件著作权登记、隐私政策、权限说明。本应用不上传个人信息，但通知权限需在隐私政策中说明。
- 医疗健康类目审核较严：定位为学习 / 文化 / 参考工具，避免「诊断、治疗、疗效、替代就医」等宣称；针刺、艾灸提示由执业医师操作。部分商店要求医疗健康资质，无法提供时建议按「教育 / 工具 / 参考」提交。
- **WHO 出版物与 GB/T 标准本身有著作权**：引用标准编号、穴位名称/定位等事实性信息通常没问题，但不要整段复制原文；本项目定位说明与功效主治为自撰或按国标校核。若需引用原文，先取得权利人许可。
- 经典原文属公有领域；出版社校注本、教材、白话译文的成段文字仍有著作权，不要直接复制。

## 6. 免责声明

穴位定位、功效、主治与养生内容仅供**学习与保健参考**，不构成诊疗建议；针刺、艾灸、放血等操作请由具备资质的医师进行。
「按之疼痛可能提示」等内容为传统理论说明，不能作为诊断依据。
