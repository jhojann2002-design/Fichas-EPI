// js/epiPdfGeneral.js
// Generación local del PDF del formato epidemiológico general (Anverso, Reverso, EPI-1 Individual)

import { asegurarPdfLib } from './epicrisis.js';
import {
  obtenerBytesPlantilla,
  prepararContextoEpiGeneral,
  sanitizePdfText
} from './epiUtils.js';

const BOXES = {"p0":{"V4":[306.38,782.1,243.59,9.12],"AC6":[388.75,762.06,23.37,10.93],"AF6":[430.88,762.06,38.47,10.93],"AJ6":[498.33,762.06,51.63,10.93],"L8":[178.88,743.82,66.52,9.12],"Q8":[245.4,743.82,108.9,9.12],"Z8":[354.3,743.82,184.18,9.12],"E11":[96.89,716.47,106.55,9.12],"N11":[203.43,716.47,79.98,9.12],"T11":[283.41,716.47,70.89,9.12],"Z11":[354.3,716.47,57.82,9.12],"AL11":[527.0,716.47,11.48,9.12],"AM11":[538.48,716.47,11.48,9.12],"D14":[85.4,689.12,21.79,9.12],"G14":[117.89,689.12,27.33,9.12],"J14":[153.93,689.12,24.95,9.12],"Q14":[245.4,689.12,49.5,9.12],"X14":[331.33,689.12,34.45,9.12],"AF14":[430.88,689.12,119.09,9.12],"F16":[107.19,670.88,224.14,9.12],"AD16":[400.24,670.88,149.73,9.12],"I18":[145.21,652.65,126.71,9.12],"S18":[271.93,652.65,116.82,9.12],"AC18":[388.75,652.65,161.21,9.12],"I20":[145.21,624.54,404.75,19.45],"M22":[190.76,615.42,359.2,9.12],"S24":[271.93,597.18,22.97,9.12],"V24":[306.38,597.18,24.95,9.12],"Y24":[342.81,597.18,22.97,9.12],"AB24":[377.27,597.18,22.97,9.12],"S26":[271.93,578.95,22.97,9.12],"V26":[306.38,578.95,24.95,9.12],"Y26":[342.81,578.95,22.97,9.12],"AB26":[377.27,578.95,22.97,9.12],"AG26":[455.49,578.95,23.3,9.12],"L27":[178.88,568.5,90.0,12.2],"M29":[190.76,551.6,12.67,9.12],"M30":[190.76,542.48,12.67,9.12],"M31":[190.76,533.36,12.67,9.12],"M32":[190.76,524.24,12.67,9.12],"M33":[190.76,515.13,12.67,9.12],"M34":[190.76,506.01,12.67,9.12],"M35":[190.76,496.89,12.67,9.12],"M36":[190.76,487.78,12.67,9.12],"V29":[306.38,551.6,13.46,9.12],"V30":[306.38,542.48,13.46,9.12],"V31":[306.38,533.36,13.46,9.12],"V32":[306.38,524.24,13.46,9.12],"V33":[306.38,515.13,13.46,9.12],"V34":[306.38,506.01,13.46,9.12],"V35":[306.38,496.89,13.46,9.12],"V36":[306.38,487.78,13.46,9.12],"AE29":[412.12,551.6,18.76,9.12],"AE30":[412.12,542.48,18.76,9.12],"AE31":[412.12,533.36,18.76,9.12],"AE32":[412.12,524.24,18.76,9.12],"AE33":[412.12,515.13,18.76,9.12],"AE34":[412.12,506.01,18.76,9.12],"AE35":[412.12,496.89,18.76,9.12],"AE36":[412.12,487.78,18.76,9.12],"AM29":[538.48,551.6,11.48,9.12],"AM30":[538.48,542.48,11.48,9.12],"AM31":[538.48,533.36,11.48,9.12],"AM32":[538.48,524.24,11.48,9.12],"AM33":[538.48,515.13,11.48,9.12],"AM34":[538.48,506.01,11.48,9.12],"AM35":[538.48,496.89,11.48,9.12],"AM36":[538.48,487.78,11.48,9.12],"H37":[135.7,478.66,253.05,9.12],"C40":[67.59,451.31,482.38,9.12],"C41":[67.59,444.93,482.38,6.38],"C42":[67.59,438.55,482.38,6.38],"C43":[67.59,432.18,482.38,6.38],"C44":[67.59,425.8,482.38,6.38],"C45":[67.59,419.43,482.38,6.38],"C46":[67.59,413.05,482.38,6.38],"C47":[67.59,406.68,482.38,6.38],"C48":[67.59,400.3,482.38,6.38],"C49":[67.59,393.93,482.38,6.38],"I51":[145.21,375.7,8.72,9.12],"K51":[167.0,375.7,11.88,9.12],"P51":[231.15,375.7,199.73,9.12],"AJ51":[498.33,375.7,51.63,9.12],"L53":[178.88,357.46,11.88,9.12],"L54":[178.88,348.35,11.88,9.12],"L55":[178.88,339.23,11.88,9.12],"Y53":[342.81,357.46,11.48,9.12],"AH53":[469.35,357.46,9.43,9.12],"Y54":[342.81,348.35,11.48,9.12],"AH54":[469.35,348.35,9.43,9.12],"AC55":[388.75,339.23,11.48,9.12],"G57":[117.89,320.99,17.81,9.12],"J57":[153.93,320.99,13.07,9.12],"S57":[271.93,320.99,22.97,9.12],"Z57":[354.3,320.99,195.67,9.12],"G60":[117.89,294.1,17.81,9.12],"I60":[145.21,294.1,8.72,9.12],"Q60":[245.4,294.1,26.53,9.12],"T60":[283.41,294.1,22.97,9.12],"W60":[319.85,294.1,22.97,9.12],"AB60":[377.27,294.1,53.61,9.12],"AH60":[469.35,294.1,80.61,9.12],"X63":[331.33,265.09,11.48,11.24],"Z63":[354.3,265.09,11.48,11.24],"AG63":[455.49,265.09,13.86,11.24],"AI63":[478.79,265.09,19.55,11.24],"J65":[153.93,246.85,13.07,9.12],"N65":[203.43,246.85,14.65,9.12],"AF65":[430.88,246.85,38.47,9.12],"AI65":[478.79,246.85,36.73,9.12],"AL65":[527.0,246.85,22.97,9.12],"J67":[153.93,228.62,13.07,9.12],"M67":[190.76,228.62,12.67,9.12],"Q67":[245.4,228.62,15.05,9.12],"D69":[85.4,210.38,11.48,9.12],"F69":[107.19,210.38,10.7,9.12],"I69":[145.21,210.38,8.72,9.12],"L69":[178.88,210.38,11.88,9.12],"O69":[218.08,210.38,13.07,9.12],"T69":[283.41,210.38,11.48,9.12],"AG69":[455.49,210.38,13.86,9.12],"AJ69":[498.33,210.38,17.18,9.12],"D71":[85.4,192.15,11.48,9.12],"F71":[107.19,192.15,10.7,9.12],"I71":[145.21,192.15,8.72,9.12],"L71":[178.88,192.15,11.88,9.12],"O71":[218.08,192.15,13.07,9.12],"T71":[283.41,192.15,11.48,9.12],"AG71":[455.49,192.15,13.86,9.12],"AK71":[515.51,192.15,34.45,9.12],"J73":[153.93,173.91,24.95,9.12],"M73":[190.76,173.91,27.32,9.12],"P73":[231.15,173.91,29.3,9.12],"AG73":[455.49,173.91,23.3,9.12],"P76":[231.15,147.02,14.25,9.12],"AB76":[377.27,147.02,11.48,9.12],"AH76":[469.35,147.02,9.43,9.12],"K78":[167.0,128.78,11.88,9.12],"R78":[260.44,128.78,11.48,9.12],"X78":[331.33,128.78,11.48,9.12],"AC78":[388.75,128.78,11.48,9.12],"AH78":[469.35,128.78,9.43,9.12],"K80":[167.0,107.36,11.88,13.22],"R80":[260.44,107.36,11.48,13.22],"V80":[306.38,107.36,13.46,13.22],"AC80":[388.75,107.36,11.48,13.22],"AG80":[455.49,107.36,94.48,13.22],"L82":[178.88,89.13,11.88,9.12],"R82":[260.44,89.13,11.48,9.12],"D84":[85.4,70.89,81.6,9.12],"K84":[167.0,70.89,127.9,9.12],"U84":[294.9,70.89,255.07,9.12],"H87":[135.7,44.0,18.23,9.12],"K87":[167.0,44.0,23.77,9.12],"N87":[203.43,44.0,27.71,9.12],"S87":[271.93,44.0,22.97,9.12],"K6":[167.0,762.06,152.85,10.93],"G63":[117.89,265.09,154.04,11.24]},"p1":{"E90":[81.87,801.97,11.07,9.8],"K90":[157.21,801.97,12.77,9.8],"O90":[212.12,801.97,14.04,9.8],"U90":[294.66,801.97,12.34,9.8],"Z90":[358.49,801.97,210.26,9.8],"L92":[169.99,782.37,12.77,9.8],"T92":[282.32,782.37,12.34,9.8],"Z92":[358.49,782.37,12.34,9.8],"AF92":[440.78,782.37,26.45,9.8],"AK92":[531.73,782.37,12.34,9.8],"L93":[169.99,772.58,12.77,9.8],"R93":[257.64,772.58,311.11,9.8],"K95":[157.21,752.98,12.77,9.8],"M95":[182.76,752.98,13.62,9.8],"S95":[269.98,752.98,12.34,9.8],"U95":[294.66,752.98,12.34,9.8],"AA95":[370.83,752.98,37.02,9.8],"AK95":[531.73,752.98,12.34,9.8],"AM95":[556.41,752.98,12.34,9.8],"J97":[143.17,733.39,14.04,9.8],"L97":[169.99,733.39,12.77,9.8],"O97":[212.12,733.39,109.36,9.8],"AB97":[383.17,733.39,24.68,9.8],"AE97":[420.63,733.39,46.61,9.8],"AH97":[482.13,733.39,61.95,9.8],"AB98":[383.17,723.59,24.68,9.8],"AE98":[420.63,723.59,46.61,9.8],"AH98":[482.13,723.59,61.95,9.8],"K100":[157.21,701.06,12.77,9.8],"M100":[182.76,701.06,13.62,9.8],"Q100":[241.47,701.06,16.17,9.8],"T100":[282.32,701.06,12.34,9.8],"Y100":[346.15,701.06,12.34,9.8],"AE100":[420.63,701.06,20.16,9.8],"AI100":[492.26,701.06,21.01,9.8],"AL100":[544.07,701.06,12.34,9.8],"AA101":[370.83,691.26,197.92,9.8],"K103":[157.21,671.67,12.77,9.8],"P103":[226.15,671.67,15.32,9.8],"U103":[294.66,671.67,12.34,9.8],"Z103":[358.49,671.67,12.34,9.8],"AE103":[420.63,671.67,20.16,9.8],"AJ103":[513.28,671.67,18.46,9.8],"K105":[157.21,652.07,12.77,9.8],"N105":[196.38,652.07,15.74,9.8],"S105":[269.98,652.07,170.8,9.8],"O107":[212.12,632.48,14.04,9.8],"S107":[269.98,632.48,12.34,9.8],"W107":[321.47,632.48,12.34,9.8],"AC107":[395.51,632.48,12.34,9.8],"AI107":[492.26,632.48,21.01,9.8],"L109":[169.99,612.88,12.77,9.8],"S109":[269.98,612.88,12.34,9.8],"Z109":[358.49,612.88,12.34,9.8],"AG109":[467.23,612.88,14.89,9.8],"N111":[196.38,593.29,15.74,9.8],"W111":[321.47,593.29,12.34,9.8],"AE111":[420.63,593.29,20.16,9.8],"AH111":[482.13,593.29,10.14,9.8],"L113":[169.99,573.7,12.77,9.8],"V113":[307.0,573.7,14.47,9.8],"AA113":[370.83,573.7,12.34,9.8],"AE113":[420.63,573.7,20.16,9.8],"AM113":[556.41,573.7,12.34,9.8],"V115":[307.0,554.1,14.47,9.8],"AA115":[370.83,554.1,12.34,9.8],"C117":[50.4,537.45,518.36,6.86],"C118":[50.4,530.59,518.36,6.86],"C119":[50.4,523.74,518.36,6.86],"C120":[50.4,516.88,518.36,6.86],"C121":[50.4,510.03,518.36,6.86],"C122":[50.4,503.17,518.36,6.86],"L139":[169.99,336.63,12.77,9.8],"N139":[196.38,336.63,15.74,9.8],"R139":[257.64,336.63,24.68,9.8],"U139":[294.66,336.63,26.81,9.8],"X139":[333.81,336.63,24.68,9.8],"AH139":[482.13,336.63,10.14,9.8],"AJ139":[513.28,336.63,18.46,9.8],"I141":[133.8,317.03,92.36,9.8],"S141":[269.98,317.03,88.51,9.8],"AE141":[420.63,317.03,148.13,9.8],"G143":[104.44,300.38,107.67,6.86],"W143":[321.47,300.38,12.34,6.86],"Y143":[346.15,300.38,12.34,6.86],"AC143":[395.51,300.38,12.34,6.86],"AF143":[440.78,300.38,26.45,6.86],"R145":[257.64,280.79,12.34,9.8],"W145":[321.47,280.79,12.34,9.8],"Z145":[358.49,280.79,12.34,9.8],"AJ145":[513.28,280.79,18.46,9.8],"E147":[81.87,261.19,11.07,9.8],"I147":[133.8,261.19,9.38,9.8],"L147":[169.99,261.19,12.77,9.8],"O147":[212.12,261.19,14.04,9.8],"U147":[294.66,261.19,12.34,9.8],"Y147":[346.15,261.19,12.34,9.8],"AC147":[395.51,261.19,12.34,9.8],"AK147":[531.73,261.19,12.34,9.8],"AE149":[420.63,241.6,20.16,9.8],"AE150":[420.63,231.8,20.16,9.8],"AE151":[420.63,222.01,20.16,9.8],"G151":[104.44,222.01,19.14,9.8],"O151":[212.12,222.01,14.04,9.8],"C126":[50.4,463.99,92.78,9.8],"J126":[143.17,463.99,26.81,9.8],"L126":[169.99,463.99,12.77,9.8],"M126":[182.76,463.99,13.62,9.8],"N126":[196.38,463.99,73.61,9.8],"S126":[269.98,463.99,88.51,9.8],"Z126":[358.49,463.99,37.02,9.8],"AC126":[395.51,463.99,12.34,9.8],"AD126":[407.85,463.99,12.77,9.8],"AE126":[420.63,463.99,46.61,9.8],"C127":[50.4,454.19,92.78,9.8],"J127":[143.17,454.19,26.81,9.8],"L127":[169.99,454.19,12.77,9.8],"M127":[182.76,454.19,13.62,9.8],"N127":[196.38,454.19,73.61,9.8],"S127":[269.98,454.19,88.51,9.8],"Z127":[358.49,454.19,37.02,9.8],"AC127":[395.51,454.19,12.34,9.8],"AD127":[407.85,454.19,12.77,9.8],"AE127":[420.63,454.19,46.61,9.8],"C128":[50.4,444.39,92.78,9.8],"J128":[143.17,444.39,26.81,9.8],"L128":[169.99,444.39,12.77,9.8],"M128":[182.76,444.39,13.62,9.8],"N128":[196.38,444.39,73.61,9.8],"S128":[269.98,444.39,88.51,9.8],"Z128":[358.49,444.39,37.02,9.8],"AC128":[395.51,444.39,12.34,9.8],"AD128":[407.85,444.39,12.77,9.8],"AE128":[420.63,444.39,46.61,9.8],"C129":[50.4,434.6,92.78,9.8],"J129":[143.17,434.6,26.81,9.8],"L129":[169.99,434.6,12.77,9.8],"M129":[182.76,434.6,13.62,9.8],"N129":[196.38,434.6,73.61,9.8],"S129":[269.98,434.6,88.51,9.8],"Z129":[358.49,434.6,37.02,9.8],"AC129":[395.51,434.6,12.34,9.8],"AD129":[407.85,434.6,12.77,9.8],"AE129":[420.63,434.6,46.61,9.8],"C130":[50.4,424.8,92.78,9.8],"J130":[143.17,424.8,26.81,9.8],"L130":[169.99,424.8,12.77,9.8],"M130":[182.76,424.8,13.62,9.8],"N130":[196.38,424.8,73.61,9.8],"S130":[269.98,424.8,88.51,9.8],"Z130":[358.49,424.8,37.02,9.8],"AC130":[395.51,424.8,12.34,9.8],"AD130":[407.85,424.8,12.77,9.8],"AE130":[420.63,424.8,46.61,9.8],"C131":[50.4,415.0,92.78,9.8],"J131":[143.17,415.0,26.81,9.8],"L131":[169.99,415.0,12.77,9.8],"M131":[182.76,415.0,13.62,9.8],"N131":[196.38,415.0,73.61,9.8],"S131":[269.98,415.0,88.51,9.8],"Z131":[358.49,415.0,37.02,9.8],"AC131":[395.51,415.0,12.34,9.8],"AD131":[407.85,415.0,12.77,9.8],"AE131":[420.63,415.0,46.61,9.8],"C132":[50.4,405.2,92.78,9.8],"J132":[143.17,405.2,26.81,9.8],"L132":[169.99,405.2,12.77,9.8],"M132":[182.76,405.2,13.62,9.8],"N132":[196.38,405.2,73.61,9.8],"S132":[269.98,405.2,88.51,9.8],"Z132":[358.49,405.2,37.02,9.8],"AC132":[395.51,405.2,12.34,9.8],"AD132":[407.85,405.2,12.77,9.8],"AE132":[420.63,405.2,46.61,9.8],"C133":[50.4,395.41,92.78,9.8],"J133":[143.17,395.41,26.81,9.8],"L133":[169.99,395.41,12.77,9.8],"M133":[182.76,395.41,13.62,9.8],"N133":[196.38,395.41,73.61,9.8],"S133":[269.98,395.41,88.51,9.8],"Z133":[358.49,395.41,37.02,9.8],"AC133":[395.51,395.41,12.34,9.8],"AD133":[407.85,395.41,12.77,9.8],"AE133":[420.63,395.41,46.61,9.8],"C134":[50.4,385.61,92.78,9.8],"J134":[143.17,385.61,26.81,9.8],"L134":[169.99,385.61,12.77,9.8],"M134":[182.76,385.61,13.62,9.8],"N134":[196.38,385.61,73.61,9.8],"S134":[269.98,385.61,88.51,9.8],"Z134":[358.49,385.61,37.02,9.8],"AC134":[395.51,385.61,12.34,9.8],"AD134":[407.85,385.61,12.77,9.8],"AE134":[420.63,385.61,46.61,9.8],"C135":[50.4,375.81,92.78,9.8],"J135":[143.17,375.81,26.81,9.8],"L135":[169.99,375.81,12.77,9.8],"M135":[182.76,375.81,13.62,9.8],"N135":[196.38,375.81,73.61,9.8],"S135":[269.98,375.81,88.51,9.8],"Z135":[358.49,375.81,37.02,9.8],"AC135":[395.51,375.81,12.34,9.8],"AD135":[407.85,375.81,12.77,9.8],"AE135":[420.63,375.81,46.61,9.8],"C136":[50.4,366.02,92.78,9.8],"J136":[143.17,366.02,26.81,9.8],"L136":[169.99,366.02,12.77,9.8],"M136":[182.76,366.02,13.62,9.8],"N136":[196.38,366.02,73.61,9.8],"S136":[269.98,366.02,88.51,9.8],"Z136":[358.49,366.02,37.02,9.8],"AC136":[395.51,366.02,12.34,9.8],"AD136":[407.85,366.02,12.77,9.8],"AE136":[420.63,366.02,46.61,9.8],"C137":[50.4,356.22,92.78,9.8],"J137":[143.17,356.22,26.81,9.8],"L137":[169.99,356.22,12.77,9.8],"M137":[182.76,356.22,13.62,9.8],"N137":[196.38,356.22,73.61,9.8],"S137":[269.98,356.22,88.51,9.8],"Z137":[358.49,356.22,37.02,9.8],"AC137":[395.51,356.22,12.34,9.8],"AD137":[407.85,356.22,12.77,9.8],"AE137":[420.63,356.22,46.61,9.8],"AG126":[467.23,463.99,101.52,9.8],"AG127":[467.23,454.19,101.52,9.8],"AG128":[467.23,444.39,101.52,9.8],"AG129":[467.23,434.6,101.52,9.8],"AG130":[467.23,424.8,101.52,9.8],"AG131":[467.23,415.0,101.52,9.8],"AG132":[467.23,405.2,101.52,9.8],"AG133":[467.23,395.41,101.52,9.8],"AG134":[467.23,385.61,101.52,9.8],"AG135":[467.23,375.81,101.52,9.8],"AG136":[467.23,366.02,101.52,9.8],"AG137":[467.23,356.22,101.52,9.8]},"p2":{"Z2":[469.58,799.32,30.19,16.5],"D6":[135.5,764.0,17.1,8.68],"E6":[152.6,764.0,15.09,8.68],"F6":[167.69,764.0,15.09,8.68],"G6":[182.78,764.0,15.09,8.68],"H6":[197.88,764.0,15.09,8.68],"I6":[212.97,764.0,15.09,8.68],"J6":[228.06,764.0,15.09,8.68],"K6":[243.16,764.0,15.09,8.68],"L6":[258.25,764.0,15.09,8.68],"V6":[409.2,764.0,105.66,8.68],"F8":[167.69,753.01,45.28,10.42],"I8":[212.97,753.01,90.56,10.42],"O8":[303.53,753.01,60.38,10.42],"S8":[363.91,753.01,75.48,10.42],"X8":[439.39,753.01,75.47,10.42],"G11":[182.78,729.86,30.19,11.58],"I11":[212.97,729.86,30.19,11.58],"K11":[243.16,729.86,30.19,11.58],"U11":[394.11,729.86,30.19,11.58],"W11":[424.3,729.86,30.19,11.58],"Y11":[454.48,729.86,30.19,11.58],"G13":[182.78,709.03,135.84,10.42],"S13":[363.91,709.03,150.95,10.42],"D16":[135.5,688.77,47.29,14.47],"G16":[182.78,688.77,45.28,14.47],"J16":[228.06,688.77,45.28,14.47],"M16":[273.35,688.77,45.28,14.47],"S16":[363.91,688.77,15.11,14.47],"T16":[379.01,688.77,15.09,14.47],"U16":[394.11,688.77,15.09,14.47],"V16":[409.2,688.77,15.09,14.47],"W16":[424.3,688.77,15.09,14.47],"X16":[439.39,688.77,15.09,14.47],"Y16":[454.48,688.77,15.09,14.47],"Z16":[469.58,688.77,15.09,14.47],"AA16":[484.67,688.77,15.09,14.47],"AB16":[499.76,688.77,15.09,14.47],"H18":[197.88,667.35,120.75,9.84],"S18":[363.91,667.35,150.95,9.84],"D20":[135.5,649.4,17.1,11],"F20":[167.69,649.4,15.09,11],"O20":[303.53,649.4,15.09,11],"P20":[318.63,649.4,15.09,11],"Q20":[333.72,649.4,30.19,11],"W20":[424.3,649.4,30.19,11],"Y20":[454.48,649.4,30.19,11],"AA20":[484.67,649.4,30.19,11],"F22":[167.69,626.05,150.94,13.5],"T22":[379.01,626.05,135.84,13.5],"D24":[135.5,605.6,47.29,13.5],"G24":[182.78,605.6,45.28,13.5],"J24":[228.06,605.6,45.28,13.5],"M24":[273.35,605.6,45.28,13.5],"S24":[363.91,605.6,15.11,13.5],"T24":[379.01,605.6,15.09,13.5],"U24":[394.11,605.6,15.09,13.5],"V24":[409.2,605.6,15.09,13.5],"W24":[424.3,605.6,15.09,13.5],"X24":[439.39,605.6,15.09,13.5],"Y24":[454.48,605.6,15.09,13.5],"Z24":[469.58,605.6,15.09,13.5],"AA24":[484.67,605.6,15.09,13.5],"AB24":[499.76,605.6,15.09,13.5],"F27":[167.69,581.28,75.47,10.42],"K27":[243.16,581.28,90.56,10.42],"Q27":[333.72,581.28,60.39,10.42],"U27":[394.11,581.28,120.75,10.42],"E29":[152.6,547.14,241.51,27.02],"X29":[439.39,547.14,75.47,27.02],"G31":[182.78,532.67,60.38,9.26],"K31":[243.16,532.67,90.56,9.26],"Q31":[333.72,532.67,60.39,9.26],"U31":[394.11,532.67,120.75,9.26],"E33":[152.6,500.45,362.26,24.7],"F35":[167.69,486.55,15.09,6.95],"H35":[197.88,486.55,15.09,6.95],"N35":[288.44,486.55,90.57,6.95],"W35":[424.3,486.55,30.19,6.95],"Y35":[454.48,486.55,30.19,6.95],"AA35":[484.67,486.55,30.19,6.95],"G37":[182.78,458.59,30.19,20.46],"I37":[212.97,458.59,30.19,20.46],"K37":[243.16,458.59,30.19,20.46],"Q38":[333.72,458.59,181.14,13.51],"G41":[182.78,437.56,15.09,6.95],"I41":[212.97,437.56,15.09,6.95],"M41":[273.35,437.56,15.09,6.95],"R41":[348.81,437.56,15.09,6.95],"T41":[379.01,437.56,15.09,6.95],"E43":[152.6,423.11,60.38,6.95],"M43":[273.35,423.11,15.09,6.95],"S43":[363.91,423.11,30.2,6.95],"U43":[394.11,423.11,30.19,6.95],"W43":[424.3,423.11,30.19,6.95],"G45":[182.78,409.04,15.09,6.95],"I45":[212.97,409.04,15.09,6.95],"U45":[394.11,409.04,75.47,6.95],"F48":[167.69,387.09,15.09,7.5],"H48":[197.88,387.09,15.09,7.5],"J49":[228.06,379.59,105.66,7.5],"Q49":[333.72,379.59,30.19,7.5],"S49":[363.91,379.59,30.2,7.5],"U49":[394.11,379.59,30.19,7.5],"W49":[424.3,379.59,30.19,7.5],"Y49":[454.48,379.59,30.19,7.5],"AA49":[484.67,379.59,30.19,7.5],"C51":[93.3,364.59,119.67,7.5],"J53":[228.06,346.67,120.75,10.42],"T53":[379.01,346.67,105.66,10.42],"C57":[93.3,311.12,104.58,10.42],"H57":[197.88,311.12,30.19,10.42],"J57":[228.06,311.12,30.19,10.42],"L57":[258.25,311.12,30.19,10.42],"N57":[288.44,311.12,15.09,10.42],"O57":[303.53,311.12,15.09,10.42],"F62":[167.69,261.92,15.09,10.42],"J62":[228.06,261.92,15.09,10.42],"O62":[303.53,261.92,15.09,10.42],"H63":[197.88,251.5,15.09,10.42],"U62":[394.11,261.92,120.75,10.42],"U63":[394.11,251.5,120.75,10.42],"E64":[152.6,241.08,347.17,10.42],"AB66":[499.76,222.56,15.09,10.42],"J69":[228.06,196.52,15.09,10.42],"J70":[228.06,186.1,15.09,10.42],"J71":[228.06,175.68,15.09,10.42],"Z69":[469.58,196.52,15.09,10.42],"Z70":[469.58,186.1,15.09,10.42],"Z71":[469.58,175.68,15.09,10.42],"L72":[258.25,167.57,30.19,8.11],"N72":[288.44,167.57,30.19,8.11],"P72":[318.63,167.57,30.19,8.11],"I74":[212.97,146.74,15.09,10.42],"L74":[258.25,146.74,15.09,10.42],"P74":[318.63,146.74,15.09,10.42],"F76":[167.69,125.9,15.09,10.42],"I76":[212.97,125.9,15.09,10.42],"S76":[363.91,125.9,166.04,10.42],"N77":[288.44,115.48,241.51,10.42],"H78":[197.88,105.07,15.09,10.42],"H79":[197.88,94.65,15.09,10.42],"H80":[197.88,84.23,15.09,10.42],"M79":[273.35,94.65,15.09,10.42],"P79":[318.63,94.65,15.09,10.42],"S79":[363.91,94.65,15.11,10.42],"M81":[273.35,73.81,15.09,10.42],"S81":[363.91,73.81,15.11,10.42],"W81":[424.3,73.81,15.09,10.42],"AA81":[484.67,73.81,15.09,10.42]}};

function truncarAlAncho(font, texto, size, maxWidth) {
  let out = texto;
  while (out.length > 0 && font.widthOfTextAtSize(out, size) > maxWidth) {
    out = out.slice(0, -1);
  }
  return out;
}

function dividirLineasPdf(font, texto, size, maxWidth, maxLines) {
  const words = texto.split(' ').filter(Boolean);
  const lines = [];
  let cur = '';

  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const cand = cur ? `${cur} ${w}` : w;
    if (font.widthOfTextAtSize(cand, size) <= maxWidth) {
      cur = cand;
    } else if (!cur) {
      lines.push(truncarAlAncho(font, w, size, maxWidth));
      if (lines.length >= maxLines) return lines;
    } else {
      lines.push(cur);
      if (lines.length >= maxLines) return lines;
      cur = truncarAlAncho(font, w, size, maxWidth);
    }
  }
  if (cur && lines.length < maxLines) {
    lines.push(truncarAlAncho(font, cur, size, maxWidth));
  }
  return lines.slice(0, maxLines);
}

function createPdfStamper(pages, boldFont) {
  const boxMaps = [BOXES.p0, BOXES.p1, BOXES.p2];

  const getBox = (pageIdx, ref) => boxMaps[pageIdx]?.[ref] || null;

  const txt = (pageIdx, ref, val, opts = {}) => {
    const safe = sanitizePdfText(val);
    if (!safe) return;
    const box = getBox(pageIdx, ref);
    if (!box) return;

    const [x, y, w, h] = box;
    const padLeft = opts.padLeft || 0;
    const padRight = opts.padRight ?? 3;
    const availW = Math.max(4, w - padLeft - padRight);
    const maxFs = opts.fontSize || Math.min(7.8, Math.max(4.8, h * 0.72));
    const minFs = opts.minSize || 3.8;

    let fs = maxFs;
    while (fs > minFs && boldFont.widthOfTextAtSize(safe, fs) > availW) {
      fs = +(fs - 0.25).toFixed(2);
    }

    const finalStr = truncarAlAncho(boldFont, safe, fs, availW);
    if (!finalStr) return;

    const tw = boldFont.widthOfTextAtSize(finalStr, fs);
    const capH = boldFont.heightAtSize(fs, { descender: false });
    const align = opts.align || 'center';

    let drawX = x + padLeft + 1.5;
    if (align === 'center') {
      drawX = x + padLeft + Math.max(0, (availW - tw) / 2);
    } else if (align === 'right') {
      drawX = x + padLeft + Math.max(0, availW - tw);
    }
    const drawY = y + Math.max(0.5, (h - capH) / 2);

    pages[pageIdx].drawText(finalStr, {
      x: drawX,
      y: drawY,
      size: fs,
      font: boldFont
    });
  };

  const wrap = (pageIdx, ref, val, maxLines = 2, opts = {}) => {
    const safe = sanitizePdfText(val);
    if (!safe) return;
    const box = getBox(pageIdx, ref);
    if (!box) return;

    const [x, y, w, h] = box;
    const padLeft = opts.padLeft || 0;
    const padRight = opts.padRight ?? 6;
    const availW = Math.max(6, w - padLeft - padRight);
    const baseMax = opts.fontSize || Math.min(7.4, Math.max(4.6, h * 0.68));
    if (boldFont.widthOfTextAtSize(safe, baseMax) <= availW || maxLines <= 1) {
      txt(pageIdx, ref, safe, opts);
      return;
    }

    const minFs = opts.minSize || 3.5;
    let fs = baseMax;
    let lines = [safe];
    while (fs >= minFs) {
      const tryLines = dividirLineasPdf(boldFont, safe, fs, availW, maxLines);
      const lineGapCheck = fs * 1.12;
      const capHCheck = boldFont.heightAtSize(fs, { descender: false });
      const blockHCheck = capHCheck + (tryLines.length - 1) * lineGapCheck;
      const fullChars = tryLines.join(' ').length;
      lines = tryLines;
      if (fullChars >= safe.length && blockHCheck <= h - 1.0) {
        break;
      }
      const nextFs = +(fs - 0.2).toFixed(2);
      if (nextFs < minFs) {
        break;
      }
      fs = nextFs;
    }

    const lineGap = fs * 1.12;
    const capH = boldFont.heightAtSize(fs, { descender: false });
    const blockH = capH + (lines.length - 1) * lineGap;
    const topBaseline = y + (h + blockH) / 2 - capH;
    const align = opts.align || 'center';

    lines.forEach((ln, idx) => {
      const tw = boldFont.widthOfTextAtSize(ln, fs);
      const drawX = align === 'center'
        ? x + padLeft + Math.max(1, (availW - tw) / 2)
        : x + padLeft + 2;
      const drawY = topBaseline - idx * lineGap;
      pages[pageIdx].drawText(ln, {
        x: drawX,
        y: drawY,
        size: fs,
        font: boldFont
      });
    });
  };

  const drawLines = (pageIdx, refs, val, opts = {}) => {
    const safe = sanitizePdfText(val);
    if (!safe || !refs.length) return;
    const firstBox = getBox(pageIdx, refs[0]);
    if (!firstBox) return;
    const padLeft = opts.padLeft ?? 2;
    const padRight = opts.padRight ?? 14;
    const fs = opts.fontSize || 6.2;
    const availW = Math.max(12, firstBox[2] - padLeft - padRight);
    const lines = dividirLineasPdf(boldFont, safe, fs, availW, refs.length);
    for (let i = 0; i < lines.length && i < refs.length; i++) {
      txt(pageIdx, refs[i], lines[i], { align: 'left', fontSize: fs, minSize: opts.minSize || 3.8, padLeft, padRight });
    }
  };

  const chk = (pageIdx, ref, isChecked, opts = {}) => {
    if (!isChecked) return;
    const box = getBox(pageIdx, ref);
    if (!box) return;
    const [x, y, w, h] = box;
    const fs = opts.fontSize || Math.min(7.8, Math.max(5.0, Math.min(w, h) * 0.66));
    const tw = boldFont.widthOfTextAtSize('X', fs);
    const capH = boldFont.heightAtSize(fs, { descender: false });
    const drawX = x + Math.max(0.5, (w - tw) / 2);
    const drawY = y + Math.max(0.5, (h - capH) / 2);
    pages[pageIdx].drawText('X', {
      x: drawX,
      y: drawY,
      size: fs,
      font: boldFont
    });
  };

  return { txt, wrap, drawLines, chk };
}

function drawGeneralAnverso({ txt, wrap, drawLines, chk }, datosObj, ctx) {
  const { up } = ctx;
  const p = 0;

  wrap(p, 'V4', up(datosObj.diagnostico_cie10), 1, { fontSize: 6.8 });
  wrap(p, 'K6', ctx.estabUp, 2, { minSize: 4.0, fontSize: 7.4 });
  txt(p, 'AC6', ctx.fa.diaPad);
  txt(p, 'AF6', ctx.fa.mesPad);
  txt(p, 'AJ6', ctx.fa.ano);
  txt(p, 'L8', ctx.provEstUp);
  txt(p, 'Q8', ctx.cantEstUp);
  txt(p, 'Z8', ctx.parrEstUp);

  txt(p, 'E11', ctx.ape1);
  txt(p, 'N11', ctx.ape2);
  txt(p, 'T11', ctx.nom1);
  txt(p, 'Z11', ctx.nom2);
  chk(p, 'AL11', ctx.sexoUp === 'MASCULINO');
  chk(p, 'AM11', ctx.sexoUp === 'FEMENINO');

  txt(p, 'D14', ctx.edadAnos);
  txt(p, 'G14', ctx.edadMeses);
  txt(p, 'J14', ctx.edadDias);
  txt(p, 'Q14', up(datosObj.estado_civil));
  txt(p, 'X14', up(datosObj.etnia));
  txt(p, 'AF14', up(datosObj.escolaridad));
  txt(p, 'F16', up(datosObj.ocupacion), { align: 'left' });
  txt(p, 'AD16', datosObj.telefono || '');

  txt(p, 'I18', ctx.provRes);
  txt(p, 'S18', ctx.cantRes);
  txt(p, 'AC18', ctx.parrRes);
  wrap(p, 'I20', ctx.dirCompletaRes, 3, { align: 'left', fontSize: 7.4, minSize: 4.5, padLeft: 2, padRight: 4 });
  txt(p, 'M22', ctx.repNombreCompleto, { align: 'left' });

  txt(p, 'S24', datosObj.hora_inicio_sintomas || '');
  txt(p, 'V24', ctx.fs.diaPad);
  txt(p, 'Y24', ctx.fs.mesPad);
  txt(p, 'AB24', ctx.fs.ano);

  txt(p, 'S26', datosObj.hora_sintoma_relevante || '');
  txt(p, 'V26', ctx.fr.diaPad);
  txt(p, 'Y26', ctx.fr.mesPad);
  txt(p, 'AB26', ctx.fr.ano);
  txt(p, 'AG26', datosObj.num_dias_sintomas || '');
  wrap(p, 'L27', up(datosObj.cual_sintoma), 2, { align: 'left', fontSize: 6.8, minSize: 4.8, padLeft: 1, padRight: 2 });

  const mapSintomas = {
    M29: 'adenopatias', M30: 'alt_neuro_periferico', M31: 'alt_neuro_central', M32: 'anorexia',
    M33: 'apnea', M34: 'artralgia', M35: 'ascitis', M36: 'cefalea',
    V29: 'cianosis', V30: 'convulsiones', V31: 'deshidratacion', V32: 'diarrea',
    V33: 'dif_respiratoria', V34: 'dolor_abdominal', V35: 'dolor_garganta', V36: 'erupcion',
    AE29: 'escalofrios', AE30: 'espasmo', AE31: 'estridor', AE32: 'fiebre',
    AE33: 'ictericia', AE34: 'mialgias', AE35: 'nauseas', AE36: 'paralisis',
    AM29: 'prurito', AM30: 'rigidez', AM31: 'sangrados', AM32: 'tos',
    AM33: 'trismus', AM34: 'vision_borrosa', AM35: 'oncocercomas', AM36: 'sudoracion'
  };
  Object.entries(mapSintomas).forEach(([ref, key]) => {
    chk(p, ref, Boolean(datosObj[key]));
  });
  txt(p, 'H37', up(datosObj.otros_signos), { align: 'left' });

  const caracTxt = up(datosObj.aplica_caracterizar_signos) === 'SI' ? up(datosObj.caracterizar_signos) : '';
  drawLines(p, Array.from({ length: 10 }, (_, i) => `C${40 + i}`), caracTxt, { fontSize: 6.2, padRight: 14 });

  const tratSi = up(datosObj.recibio_tratamiento) === 'SI';
  chk(p, 'I51', tratSi);
  chk(p, 'K51', up(datosObj.recibio_tratamiento) === 'NO');
  txt(p, 'P51', tratSi ? up(datosObj.especificar_tratamiento) : '', { align: 'left' });
  txt(p, 'AJ51', tratSi ? up(datosObj.tiempo_tratamiento) : '');

  const evoUp = up(datosObj.evolucion);
  chk(p, 'L53', evoUp === 'MEJORÓ' || evoUp === 'MEJORO');
  chk(p, 'L54', evoUp === 'IGUALES CONDICIONES');
  chk(p, 'L55', evoUp === 'EMPEORÓ' || evoUp === 'EMPEORO');

  const lugTUp = up(datosObj.lugar_tratamiento);
  chk(p, 'Y53', tratSi && lugTUp === 'DOMICILIO');
  chk(p, 'AH53', tratSi && lugTUp === 'UNIDADES DE SALUD DEL MSP');
  chk(p, 'Y54', tratSi && lugTUp === 'FARMACIA');
  chk(p, 'AH54', tratSi && lugTUp.includes('SECTOR P'));
  chk(p, 'AC55', tratSi && lugTUp === 'UNIDADES DE SALUD PRIVADAS');

  const ctrlUp = up(datosObj.asistio_controles);
  chk(p, 'G57', tratSi && ctrlUp === 'SI');
  chk(p, 'J57', tratSi && ctrlUp === 'NO');
  txt(p, 'S57', (tratSi && ctrlUp === 'SI') ? (datosObj.cuantos_controles || '') : '');
  txt(p, 'Z57', tratSi ? up(datosObj.quien_receto) : '', { align: 'left' });

  const hospSi = ctx.hospUp === 'SI';
  chk(p, 'G60', hospSi);
  chk(p, 'I60', ctx.hospUp === 'NO');
  txt(p, 'Q60', hospSi ? ctx.fh.diaPad : '');
  txt(p, 'T60', hospSi ? ctx.fh.mesPad : '');
  txt(p, 'W60', hospSi ? ctx.fh.ano : '');
  txt(p, 'AB60', hospSi ? ctx.hcEfectiva : '');
  txt(p, 'AH60', hospSi ? up(datosObj.servicio_hosp) : '');
  txt(p, 'G63', hospSi ? up(datosObj.nombre_hospital) : '', { align: 'left', padRight: 10, minSize: 3.4, fontSize: 7.4 });
  chk(p, 'X63', hospSi && ctx.redPrivUp === 'SI');
  chk(p, 'Z63', hospSi && ctx.redPrivUp === 'NO');
  chk(p, 'AG63', hospSi && ctx.uciUp === 'SI');
  chk(p, 'AI63', hospSi && ctx.uciUp === 'NO');

  chk(p, 'J65', ctx.condEgUp === 'VIVO');
  chk(p, 'N65', ctx.esFallecido);
  txt(p, 'AF65', ctx.esFallecido ? ctx.ff.diaPad : '');
  txt(p, 'AI65', ctx.esFallecido ? ctx.ff.mesPad : '');
  txt(p, 'AL65', ctx.esFallecido ? ctx.ff.ano : '');

  const vacUp = up(datosObj.antecedente_vacunal);
  chk(p, 'J67', vacUp === 'SI');
  chk(p, 'M67', vacUp === 'NO');
  chk(p, 'Q67', vacUp === 'DESCONOCE');
  const mapVac = {
    D69: 'bcg', F69: 'hb', I69: 'rota', L69: 'opv',
    O69: 'penta', T69: 'influenza', AG69: 'neumococo_conj', AJ69: 'sr',
    D71: 'fa', F71: 'dt', I71: 'dpt', L71: 'dt_adulto',
    O71: 'srp', T71: 'varicela', AG71: 'neumococo_poli'
  };
  if (vacUp === 'SI') {
    Object.entries(mapVac).forEach(([ref, k]) => chk(p, ref, Boolean(datosObj[k])));
    txt(p, 'AK71', up(datosObj.otras_vacunas), { align: 'left' });
    txt(p, 'J73', ctx.fv.diaPad);
    txt(p, 'M73', ctx.fv.mesPad);
    txt(p, 'P73', ctx.fv.ano);
    txt(p, 'AG73', up(datosObj.num_dosis));

    const fInfoUp = up(datosObj.fuente_info);
    chk(p, 'P76', fInfoUp.includes('TARJETA'));
    chk(p, 'AB76', fInfoUp.includes('REGISTRO'));
    chk(p, 'AH76', fInfoUp === 'VERBAL');
  }

  chk(p, 'K78', !ctx.expNinguno && datosObj.exp_animal_vivo);
  chk(p, 'R78', !ctx.expNinguno && datosObj.exp_animal_muerto);
  chk(p, 'X78', !ctx.expNinguno && datosObj.exp_agua_suelo);
  chk(p, 'AC78', !ctx.expNinguno && datosObj.exp_basurales);
  chk(p, 'AH78', ctx.expNinguno);

  chk(p, 'K80', !ctx.expNinguno && datosObj.exp_metanol);
  chk(p, 'R80', !ctx.expNinguno && datosObj.exp_persona_sint);
  chk(p, 'V80', !ctx.expNinguno && datosObj.exp_alimentos);
  chk(p, 'AC80', !ctx.expNinguno && datosObj.exp_plaguicidas);
  txt(p, 'AG80', !ctx.expNinguno ? up(datosObj.exp_otros) : '', { align: 'left' });

  chk(p, 'L82', !ctx.expNinguno && datosObj.exp_metales_pesados);
  chk(p, 'R82', !ctx.expNinguno && datosObj.exp_solventes);

  txt(p, 'D84', !ctx.expNinguno ? up(datosObj.lugar_contacto) : '', { align: 'center', padRight: 6, minSize: 3.4 });
  txt(p, 'K84', !ctx.expNinguno ? up(datosObj.forma_contacto) : '', { align: 'center', padRight: 6, minSize: 3.4 });
  txt(p, 'U84', !ctx.expNinguno ? up(datosObj.origen_objeto) : '', { align: 'left', padRight: 6, minSize: 3.4 });
  txt(p, 'H87', !ctx.expNinguno ? ctx.fc.diaPad : '');
  txt(p, 'K87', !ctx.expNinguno ? ctx.fc.mesPad : '');
  txt(p, 'N87', !ctx.expNinguno ? ctx.fc.ano : '');
  txt(p, 'S87', !ctx.expNinguno ? (datosObj.hora_contacto || '') : '');
}

function drawGeneralReverso({ txt, wrap, drawLines, chk }, datosObj, ctx) {
  const { up } = ctx;
  const p = 1;

  const habAgua = !ctx.expNinguno && (datosObj.exp_agua_suelo || datosObj.exp_alimentos);
  const esProcStd = ['CASA', 'RESTAURANTE', 'CALLE', 'REUNIÓN SOCIAL', 'REUNION SOCIAL'].includes(ctx.procAguaVal);
  chk(p, 'E90', habAgua && ctx.procAguaVal === 'CASA');
  chk(p, 'K90', habAgua && ctx.procAguaVal === 'RESTAURANTE');
  chk(p, 'O90', habAgua && ctx.procAguaVal === 'CALLE');
  chk(p, 'U90', habAgua && (ctx.procAguaVal === 'REUNIÓN SOCIAL' || ctx.procAguaVal === 'REUNION SOCIAL'));
  txt(p, 'Z90', (habAgua && ctx.procAguaVal && !esProcStd) ? ctx.procAguaVal : '', { align: 'left' });

  const esTipoStd = [
    'OCUPACIONAL', 'DESCONOCIDA', 'INTENCIONAL SUICIDA', 'INTENTO SUICIDA',
    'INTENCIONAL HOMICIDA', 'INTENTO HOMICIDA', 'REACCIÓN ADVERSA', 'REACCION ADVERSA', 'ACCIDENTAL'
  ].includes(ctx.tipoExpVal);
  chk(p, 'L92', !ctx.expNinguno && ctx.tipoExpVal === 'OCUPACIONAL');
  chk(p, 'T92', !ctx.expNinguno && ctx.tipoExpVal === 'DESCONOCIDA');
  chk(p, 'Z92', !ctx.expNinguno && (ctx.tipoExpVal === 'INTENCIONAL SUICIDA' || ctx.tipoExpVal === 'INTENTO SUICIDA'));
  chk(p, 'AF92', !ctx.expNinguno && (ctx.tipoExpVal === 'INTENCIONAL HOMICIDA' || ctx.tipoExpVal === 'INTENTO HOMICIDA'));
  chk(p, 'AK92', !ctx.expNinguno && (ctx.tipoExpVal === 'REACCIÓN ADVERSA' || ctx.tipoExpVal === 'REACCION ADVERSA'));
  chk(p, 'L93', !ctx.expNinguno && ctx.tipoExpVal === 'ACCIDENTAL');
  txt(p, 'R93', (!ctx.expNinguno && ctx.tipoExpVal && !esTipoStd) ? ctx.tipoExpVal : '', { align: 'left' });

  chk(p, 'K95', up(datosObj.transfusion) === 'SI');
  chk(p, 'M95', up(datosObj.transfusion) === 'NO');
  chk(p, 'S95', ctx.sexoUp !== 'MASCULINO' && ctx.embUp === 'SI');
  chk(p, 'U95', ctx.sexoUp !== 'MASCULINO' && ctx.embUp === 'NO');
  txt(p, 'AA95', ctx.semGest);
  chk(p, 'AK95', up(datosObj.quimioterapia) === 'SI');
  chk(p, 'AM95', up(datosObj.quimioterapia) === 'NO');

  chk(p, 'J97', ctx.viajeSi);
  chk(p, 'L97', up(datosObj.realizo_viaje) === 'NO');
  txt(p, 'O97', ctx.viajeSi ? ctx.lugarViajeUp : '', { align: 'left' });
  txt(p, 'AB97', ctx.viajeSi ? ctx.fvd.diaPad : '');
  txt(p, 'AE97', ctx.viajeSi ? ctx.fvd.mesPad : '');
  txt(p, 'AH97', ctx.viajeSi ? ctx.fvd.ano : '');
  txt(p, 'AB98', ctx.viajeSi ? ctx.fvh.diaPad : '');
  txt(p, 'AE98', ctx.viajeSi ? ctx.fvh.mesPad : '');
  txt(p, 'AH98', ctx.viajeSi ? ctx.fvh.ano : '');

  const otrosEnfSi = up(datosObj.otros_enfermos) === 'SI';
  const dondeUp = up(datosObj.donde_enfermos).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  chk(p, 'K100', otrosEnfSi);
  chk(p, 'M100', up(datosObj.otros_enfermos) === 'NO');
  chk(p, 'Q100', otrosEnfSi && dondeUp === 'CASA');
  chk(p, 'T100', otrosEnfSi && dondeUp === 'BARRIO');
  chk(p, 'Y100', otrosEnfSi && dondeUp.includes('TRABAJO'));
  chk(p, 'AE100', otrosEnfSi && dondeUp.includes('ESTABLECIMIENTO'));
  chk(p, 'AI100', otrosEnfSi && dondeUp === 'DESCONOCIDO');
  chk(p, 'AL100', otrosEnfSi && dondeUp === 'OTRO');
  if (otrosEnfSi && dondeUp === 'OTRO' && datosObj.donde_enfermos_otro) {
    txt(p, 'AA101', up(datosObj.donde_enfermos_otro), { align: 'left', padLeft: 12 });
  }

  chk(p, 'K103', ctx.tipoCasoUp === 'AUTOCTONO');
  chk(p, 'P103', ctx.tipoCasoUp === 'IMPORTADO');
  chk(p, 'U103', ctx.tipoCasoUp === 'INTRODUCIDO');
  chk(p, 'Z103', ctx.tipoCasoUp === 'INDICATIVO');
  chk(p, 'AE103', ctx.tipoCasoUp === 'INDUCIDO');
  chk(p, 'AJ103', ctx.tipoCasoUp === 'NO APLICA');

  const comorSi = up(datosObj.comorbilidades) === 'SI';
  chk(p, 'K105', comorSi);
  chk(p, 'N105', up(datosObj.comorbilidades) === 'NO');
  txt(p, 'S105', comorSi ? up(datosObj.especificar_comor) : '', { align: 'left' });

  const mapHep = {
    O107: 'hep_fr_madre_vhb', S107: 'hep_fr_transfusiones', W107: 'hep_fr_hemodialisis',
    AC107: 'hep_fr_trasplante', AI107: 'hep_fr_drogas',
    L109: 'hep_fr_tatuajes', S109: 'hep_fr_sexo_hombres', Z109: 'hep_fr_sexo_mujeres', AG109: 'hep_fr_sexo_hm',
    N111: 'hep_fr_pinchazos', W111: 'hep_fr_cepillos', AE111: 'hep_fr_madre_vhc', AH111: 'hep_fr_cirugias',
    L113: 'hep_fr_dentales',
    V113: 'hep_mt_materno', AA113: 'hep_mt_horizontal', AE113: 'hep_mt_sexual', AM113: 'hep_mt_transfusiones',
    V115: 'hep_mt_percutanea', AA115: 'hep_mt_nosocomial'
  };
  Object.entries(mapHep).forEach(([ref, k]) => chk(p, ref, ctx.hepAplica && Boolean(datosObj[k])));

  const partesFactores = [
    up(datosObj.carac_factores),
    up(datosObj.obs_epidemiologicas),
    ctx.hepAplica ? up(datosObj.hep_otros_txt) : ''
  ].filter(Boolean).join(' | ');
  drawLines(p, Array.from({ length: 6 }, (_, i) => `C${117 + i}`), partesFactores, { fontSize: 6.0, padRight: 8 });

  for (let i = 0; i < ctx.todosContactos.length; i++) {
    const r2 = 126 + i;
    const c = ctx.todosContactos[i] || {};
    const hasNom = Boolean(c.nombre && String(c.nombre).trim());
    if (!hasNom) continue;
    const cSexo = up(c.sexo);
    const dirVal = up(c.dir !== undefined ? c.dir : c.direccion);
    const enfermoSi = up(c.enfermo) === 'SI';
    const enfermoNo = up(c.enfermo) === 'NO';
    wrap(p, `C${r2}`, up(c.nombre), 2, { align: 'left', fontSize: 5.2, minSize: 3.5, padRight: 4 });
    txt(p, `J${r2}`, c.edad || '', { fontSize: 5.5 });
    chk(p, `L${r2}`, cSexo === 'M', { fontSize: 5.8 });
    chk(p, `M${r2}`, cSexo === 'F', { fontSize: 5.8 });
    wrap(p, `N${r2}`, up(c.relacion), 2, { align: 'center', fontSize: 5.2, minSize: 3.5, padRight: 4 });
    wrap(p, `S${r2}`, dirVal, 2, { align: 'left', fontSize: 5.0, minSize: 3.4, padRight: 4 });
    wrap(p, `Z${r2}`, up(c.lugar), 2, { align: 'center', fontSize: 5.0, minSize: 3.4, padRight: 4 });
    chk(p, `AC${r2}`, enfermoSi, { fontSize: 5.8 });
    chk(p, `AD${r2}`, enfermoNo, { fontSize: 5.8 });
    if (enfermoSi) {
      txt(p, `AE${r2}`, c.fecha || '', { fontSize: 5.1, minSize: 3.6, padRight: 2 });
      wrap(p, `AG${r2}`, up(c.obs), 2, { align: 'left', fontSize: 5.0, minSize: 3.4, padRight: 4 });
    }
  }

  chk(p, 'L139', ctx.muestraSi);
  chk(p, 'N139', up(datosObj.muestra) === 'NO');
  txt(p, 'R139', ctx.muestraSi ? ctx.fm.diaPad : '');
  txt(p, 'U139', ctx.muestraSi ? ctx.fm.mesPad : '');
  txt(p, 'X139', ctx.muestraSi ? ctx.fm.ano : '');
  chk(p, 'AH139', ctx.muestraSi && up(datosObj.antes_tratamiento) === 'SI');
  chk(p, 'AJ139', ctx.muestraSi && up(datosObj.antes_tratamiento) === 'NO');

  txt(p, 'I141', ctx.muestraSi ? [ctx.resUp, up(datosObj.agente)].filter(Boolean).join(' - ') : '', { align: 'left' });
  txt(p, 'S141', ctx.muestraSi ? up(datosObj.tecnica) : '', { align: 'left' });
  txt(p, 'AE141', ctx.muestraSi ? up(datosObj.tipo_muestra) : '', { align: 'left' });
  txt(p, 'G143', ctx.muestraSi ? ctx.resUp : '');

  chk(p, 'W143', ctx.hospUp === 'SI' && ctx.uciUp !== 'SI');
  chk(p, 'Y143', ctx.hospUp === 'SI' && ctx.uciUp === 'SI');
  chk(p, 'AC143', ctx.hospUp === 'NO' && Boolean(datosObj.fecha_atencion));

  chk(p, 'R145', ctx.condEgUp === 'VIVO');
  chk(p, 'W145', ctx.condEgUp === 'CON DISCAPACIDAD');
  chk(p, 'Z145', ctx.esFallecido);

  const esConfirmadoGen = ctx.resUp === 'POSITIVO' || ctx.confUp !== '';
  chk(p, 'I147', esConfirmadoGen);
  chk(p, 'AJ145', !esConfirmadoGen && ctx.resUp === 'NEGATIVO');
  chk(p, 'E147', !esConfirmadoGen && (ctx.resUp === 'DUDOSO' || ctx.resUp === 'NO CONCLUYENTE'));

  chk(p, 'L147', ctx.hepAplica && ctx.hepExpoUp.includes('CON RIESGO'));
  chk(p, 'O147', ctx.hepAplica && ctx.hepExpoUp.includes('SIN RIESGO'));

  chk(p, 'U147', ctx.esaviAplica && ctx.esaviClasifUp.includes('VACUNA'));
  chk(p, 'Y147', ctx.esaviAplica && ctx.esaviClasifUp.includes('COINCIDENTE'));
  chk(p, 'AC147', ctx.esaviAplica && ctx.esaviClasifUp.includes('NO CONCL'));
  chk(p, 'AK147', ctx.esaviAplica && (ctx.esaviClasifUp.includes('ESTRATEGIA') || ctx.esaviClasifUp.includes('PROGRAMA')));

  chk(p, 'AE149', ctx.confUp.includes('LAB'));
  chk(p, 'AE150', ctx.confUp.includes('CL'));
  chk(p, 'AE151', ctx.confUp.includes('NEXO'));

  chk(p, 'G151', ctx.tipoBroteUp.includes('AISLADO'));
  chk(p, 'O151', ctx.tipoBroteUp.includes('BROTE'));
}

function drawGeneralEpi1({ txt, wrap, chk }, datosObj, ctx) {
  const { up } = ctx;
  const p = 2;
  const colsCedula = ['S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z', 'AA', 'AB'];

  txt(p, 'Z2', ctx.semanaEpi, { fontSize: 9.0 });

  chk(p, 'D6', ctx.instUp === 'MSP' || ctx.instUp.includes('SALUD PUBLICA') || ctx.instUp.includes('SALUD PÚBLICA'));
  chk(p, 'E6', ctx.instUp === 'IESS' || ctx.instUp.includes('SEGURIDAD SOCIAL'));
  chk(p, 'F6', ctx.instUp === 'FFAA' || ctx.instUp === 'ISSFA' || ctx.instUp.includes('FUERZAS ARMADAS'));
  chk(p, 'G6', ctx.instUp === 'POL' || ctx.instUp === 'ISSPOL' || ctx.instUp.includes('POLIC'));
  chk(p, 'H6', ctx.instUp.includes('JBG') || ctx.instUp.includes('BENEFICENCIA'));
  chk(p, 'I6', ctx.instUp === 'MEC' || ctx.instUp.includes('EDUCAC'));
  chk(p, 'J6', ctx.instUp === 'DRS');
  chk(p, 'K6', ctx.instUp.includes('PRIV'));
  chk(p, 'L6', ctx.instUp === 'ONG' || ctx.instUp.includes('FUNDAC'));

  wrap(p, 'V6', ctx.estabUp, 2, { minSize: 4.0 });
  txt(p, 'F8', ctx.zonaNum);
  txt(p, 'I8', ctx.provEstUp);
  txt(p, 'O8', ctx.cantEstUp);
  txt(p, 'S8', ctx.parrEstUp);
  txt(p, 'X8', ctx.distrito);

  txt(p, 'G11', ctx.fa.diaPad);
  txt(p, 'I11', ctx.fa.mesPad);
  txt(p, 'K11', ctx.fa.ano);
  txt(p, 'U11', ctx.fa.diaPad);
  txt(p, 'W11', ctx.fa.mesPad);
  txt(p, 'Y11', ctx.fa.ano);

  txt(p, 'G13', ctx.medicoNombre, { align: 'left' });
  txt(p, 'S13', ctx.medicoCargo);

  txt(p, 'D16', ctx.ape1);
  txt(p, 'G16', ctx.ape2);
  txt(p, 'J16', ctx.nom1);
  txt(p, 'M16', ctx.nom2);
  colsCedula.forEach((col, idx) => {
    if (ctx.ced[idx]) txt(p, `${col}16`, ctx.ced[idx], { fontSize: 8.0 });
  });

  txt(p, 'H18', ctx.hc);
  txt(p, 'S18', up(datosObj.nacionalidad));

  chk(p, 'D20', ctx.sexoUp === 'MASCULINO');
  chk(p, 'F20', ctx.sexoUp === 'FEMENINO');
  txt(p, 'O20', ctx.fn.diaPad);
  txt(p, 'P20', ctx.fn.mesPad);
  txt(p, 'Q20', ctx.fn.ano);
  txt(p, 'W20', ctx.edadAnos);
  txt(p, 'Y20', ctx.edadMeses);
  txt(p, 'AA20', ctx.edadDias);

  txt(p, 'F22', up(datosObj.ocupacion), { align: 'left' });
  txt(p, 'T22', up(datosObj.etnia));

  txt(p, 'D24', ctx.repNomParts.ape1);
  txt(p, 'G24', ctx.repNomParts.ape2);
  txt(p, 'J24', ctx.repNomParts.nom1);
  txt(p, 'M24', ctx.repNomParts.nom2);
  colsCedula.forEach((col, idx) => {
    if (ctx.cedRep[idx]) txt(p, `${col}24`, ctx.cedRep[idx], { fontSize: 8.0 });
  });

  txt(p, 'F27', ctx.paisRes);
  txt(p, 'K27', ctx.provRes);
  txt(p, 'Q27', ctx.cantRes);
  txt(p, 'U27', ctx.parrRes);
  wrap(p, 'E29', ctx.dirCompletaRes, 4, { align: 'left', fontSize: 7.2, minSize: 4.5, padLeft: 2, padRight: 4 });
  txt(p, 'X29', datosObj.telefono || '');

  txt(p, 'G31', ctx.paisProb);
  txt(p, 'K31', ctx.provProb);
  txt(p, 'Q31', ctx.cantProb);
  txt(p, 'U31', ctx.parrProb);
  wrap(p, 'E33', ctx.dirProb, 3, { align: 'left', fontSize: 7.2, minSize: 4.5, padLeft: 2, padRight: 4 });

  chk(p, 'F35', ctx.viajeSi);
  chk(p, 'H35', up(datosObj.realizo_viaje) === 'NO');
  txt(p, 'N35', ctx.viajeSi ? ctx.lugarViajeUp : '');
  txt(p, 'W35', ctx.viajeSi ? ctx.fvd.diaPad : '');
  txt(p, 'Y35', ctx.viajeSi ? ctx.fvd.mesPad : '');
  txt(p, 'AA35', ctx.viajeSi ? ctx.fvd.ano : '');

  txt(p, 'G37', ctx.fs.diaPad);
  txt(p, 'I37', ctx.fs.mesPad);
  txt(p, 'K37', ctx.fs.ano);
  wrap(p, 'Q38', up(datosObj.diagnostico_cie10), 2, { fontSize: 6.8, padLeft: 4, padRight: 6, minSize: 3.5 });

  const vacUp = up(datosObj.antecedente_vacunal);
  chk(p, 'G41', vacUp === 'SI');
  chk(p, 'I41', vacUp === 'NO');
  chk(p, 'M41', vacUp === 'DESCONOCE');

  chk(p, 'R41', ctx.esaviAplica && ctx.esaviGraveUp === 'SI');
  chk(p, 'T41', ctx.esaviAplica && ctx.esaviGraveUp === 'NO');

  if (vacUp === 'SI') {
    wrap(p, 'E43', ctx.vacunasLista, 2, { minSize: 3.4 });
    txt(p, 'M43', up(datosObj.num_dosis));
    txt(p, 'S43', ctx.fv.diaPad);
    txt(p, 'U43', ctx.fv.mesPad);
    txt(p, 'W43', ctx.fv.ano);
  }

  chk(p, 'G45', ctx.sexoUp !== 'MASCULINO' && ctx.embUp === 'SI');
  chk(p, 'I45', ctx.sexoUp !== 'MASCULINO' && ctx.embUp === 'NO');
  txt(p, 'U45', ctx.semGest);

  chk(p, 'F48', ctx.muestraSi);
  chk(p, 'H48', up(datosObj.muestra) === 'NO');
  if (ctx.muestraSi) {
    txt(p, 'J49', up(datosObj.tipo_muestra), { align: 'left', padLeft: 17 });
    txt(p, 'Q49', ctx.fm.diaPad);
    txt(p, 'S49', ctx.fm.mesPad);
    txt(p, 'U49', ctx.fm.ano);
    txt(p, 'W49', ctx.fm.diaPad);
    txt(p, 'Y49', ctx.fm.mesPad);
    txt(p, 'AA49', ctx.fm.ano);
    txt(p, 'C51', ctx.estabUp || ctx.instUp, { align: 'left', minSize: 3.8 });
    txt(p, 'J53', ctx.medicoNombre, { align: 'left', padLeft: 4, padRight: 6, minSize: 3.5 });

    txt(p, 'C57', up(datosObj.tipo_muestra), { align: 'left', padLeft: 14 });
    txt(p, 'H57', ctx.fm.diaPad);
    txt(p, 'J57', ctx.fm.mesPad);
    txt(p, 'L57', ctx.fm.ano);
    chk(p, 'N57', up(datosObj.muestra_adecuada) === 'SI');
    chk(p, 'O57', up(datosObj.muestra_adecuada) === 'NO');

    chk(p, 'F62', ctx.resUp === 'POSITIVO');
    chk(p, 'J62', ctx.resUp === 'NEGATIVO');
    chk(p, 'O62', ctx.resUp === 'DUDOSO' || ctx.resUp === 'INDETERMINADO');
    chk(p, 'H63', ctx.resUp === 'NO PROCESADA');
    txt(p, 'U62', up(datosObj.agente), { align: 'left' });
    txt(p, 'U63', up(datosObj.tecnica), { align: 'left' });
  }
  txt(p, 'E64', up(datosObj.obs_epidemiologicas), { align: 'left' });

  txt(p, 'AB66', String(ctx.totalSintomaticos));

  chk(p, 'J69', ctx.hospUp === 'NO' && Boolean(datosObj.fecha_atencion));
  chk(p, 'J70', ctx.hospUp === 'SI' && ctx.uciUp !== 'SI');
  chk(p, 'J71', ctx.hospUp === 'SI' && ctx.uciUp === 'SI');

  chk(p, 'Z69', ctx.condEgUp === 'VIVO');
  chk(p, 'Z70', ctx.condEgUp === 'CON DISCAPACIDAD');
  chk(p, 'Z71', ctx.esFallecido);
  if (ctx.esFallecido) {
    txt(p, 'L72', ctx.ff.diaPad);
    txt(p, 'N72', ctx.ff.mesPad);
    txt(p, 'P72', ctx.ff.ano);
  }

  const esConfirmadoEpi1 = ctx.resUp === 'POSITIVO' || ctx.confUp !== '';
  chk(p, 'I74', esConfirmadoEpi1);
  chk(p, 'L74', !esConfirmadoEpi1 && ctx.resUp === 'NEGATIVO');
  chk(p, 'P74', !esConfirmadoEpi1 && (ctx.resUp === 'DUDOSO' || ctx.resUp === 'NO CONCLUYENTE'));

  if (ctx.hepAplica) {
    chk(p, 'F76', ctx.hepExpoUp.includes('CON RIESGO'));
    chk(p, 'I76', ctx.hepExpoUp.includes('SIN RIESGO'));
    wrap(p, 'N77', ctx.hepFactoresResumen, 2, { align: 'left', fontSize: 5.0, minSize: 3.4, padRight: 10 });
  }

  chk(p, 'H78', ctx.confUp.includes('LAB'));
  chk(p, 'H79', ctx.confUp.includes('CL'));
  chk(p, 'H80', ctx.confUp.includes('NEXO'));

  chk(p, 'M79', ctx.tipoCasoUp === 'IMPORTADO');
  chk(p, 'P79', ctx.tipoCasoUp === 'AUTOCTONO');
  chk(p, 'S79', ctx.tipoCasoUp === 'NO APLICA');

  if (ctx.esaviAplica) {
    chk(p, 'M81', ctx.esaviClasifUp.includes('VACUNA'));
    chk(p, 'S81', ctx.esaviClasifUp.includes('ESTRATEGIA') || ctx.esaviClasifUp.includes('PROGRAMA'));
    chk(p, 'W81', ctx.esaviClasifUp.includes('NO CONCL'));
    chk(p, 'AA81', ctx.esaviClasifUp.includes('COINCIDENTE'));
  }
}

export async function procesarFichaEpiGeneralPdf(datosObj) {
  const { PDFDocument, StandardFonts } = await asegurarPdfLib();
  const pdfBytes = await obtenerBytesPlantilla('./formato_epi_general.pdf', 'epi_general_pdf');
  const pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
  const pages = pdfDoc.getPages();
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const ctx = prepararContextoEpiGeneral(datosObj || {});
  const stamper = createPdfStamper(pages, boldFont);

  drawGeneralAnverso(stamper, datosObj || {}, ctx);
  drawGeneralReverso(stamper, datosObj || {}, ctx);
  drawGeneralEpi1(stamper, datosObj || {}, ctx);

  return pdfDoc;
}
