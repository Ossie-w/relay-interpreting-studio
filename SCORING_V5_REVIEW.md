# Relay v5.1 评分评级实施补充 / Scoring and rating implementation addendum

日期 / Date: 2026-12-10。基于用户的 `relay_ai_scoring_rating_manual_v5_bilingual.md`。原文件保持不变。
量表标识仍为 relay-level-5，实施修订号 v5-calibrated-20261210。以下是训练用途的产品规则，尚未经过教师评分样本校准，不是已验证的标准化考试量表。

## 审阅与修订

1. 原门控 g(r)=min(1,r/0.5) 下，译对一半且其余全漏时内容分为 68/80，加流畅度20分达到88。改为 g(r)=sqrt(r)，同例约52/80，总分72。它仍减少漏译的重复惩罚，但避免50%尝试即获得全部准确率权重。需后续用教师标注样本校准。
2. 保留准确性40、完整性25、词汇表达15、声学流畅度20。后者只估计长停顿，不能测发音、重音、语调或专业表达，报告明确标注局限；无可用录音不编造20分，只显示内容分/80及内容等级。
3. 评级：A≥90，B≥75，C≥60，否则D。A另需完整性≥23/25，B另需≥19/25；缺录音时仅为内容等级，用内容分×1.25判断，不称总分。旧版本记录按旧规则显示，不静默重算。
4. 材料生成难度 Beginner/Intermediate/Advanced 与用户感知难度分开。提交评分必须选择：难、偏难、适中、偏易、容易。不能把选择“难”当作水平高或事实错误免责。
5. 先生成一致的证据基础评分，再由代码只对“准确性2、词汇1、awkward_expression 且非wrong_term”的单元微调：难最多+2，偏难最多+1，适中0，偏易最多−1，容易最多−2。调整限额按符合条件单元权重占比计算，且不越过词汇0–15范围。满分、漏译、数字/否定/主体事实错误不加分；没有表达问题的简单材料不凭空扣分。模型接收自评难度但不得重复加减分。报告保存基础分、调节量、自评难度和最终分。
6. 单元采用可复算的长度权重：每12英文词或约24汉字一档，1–4封顶。它是信息量的粗略代理，不声称等于命题密度。当前不使用额外模型抽取重写原文。
7. 主审容忍大小写、空格、标点、ASR断句与疑似同音错误。证据归一化匹配后仍显示原始引文。事实错/数字错/否定反转封顶准确性；不把同一事实错误再计为术语扣分。
8. 盲审覆盖完整尝试及部分尝试但准确性满分的单元，必须返回 accuracyIds；检查遗漏、事实偏差与表达问题。缺失或非法审查结果重试，不默认满分。
9. 词库数量不足不阻断已完成评分；筛选有效双语短语，单批最多8条，多批去重最多12条。多批全局重算分数并基于全部单元的错误标签与证据生成综合建议。
10. 长稿仍给主审完整学习者转写以保留重排对齐，尚未实施滑动窗口；不能按比例截取转写假定语义位置一致。后续需要可靠检索对齐后再优化延迟。
11. temperature=0 减少随机性，但不保证模型输出完全确定。上线前应建立人工评分参考集，检查重测波动、两方向偏差、ASR不确定案例与自评难度刷分风险。

## English implementation summary

The v5.1 implementation retains the 40/25/15/20 allocation but uses sqrt(attempted weight / total weight) as the omission gate. Half-perfect/half-omitted input therefore scores about 52/80 rather than 68/80. Thresholds are A90/B75/C60, with coverage requirements 23/25 and 19/25 for A and B. Missing audio yields a content-only rating.

Perceived material difficulty is separate from generated proficiency level and required before assessment. A transparent, code-controlled expression adjustment is bounded by ±2 points and the eligible-unit weight share. It applies only to intelligible awkward expression with accurate meaning; it never compensates for omissions, incorrect facts, polarity, numbers or terminology, and never penalizes a perfect easy attempt. The report retains baseline, adjustment, selected difficulty and rubric revision.

Length weights (1–4) are reproducible proxies, not validated information-density measures. The model uses the full learner transcript for alignment; sliding-window retrieval remains unimplemented. ASR tolerance, normalized evidence matching, expanded factual audit, soft vocabulary recovery and global multi-batch synthesis are implemented. Acoustic delivery estimates pauses only. Human calibration is still required before treating this as a standardized assessment.
