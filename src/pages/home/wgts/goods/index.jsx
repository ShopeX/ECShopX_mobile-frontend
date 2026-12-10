/**
 * Copyright © ShopeX （http://www.shopex.cn）. All rights reserved.
 * See LICENSE file for license details.
 */
import React, { useState, useEffect, useMemo, useContext, useCallback } from 'react'
import Taro, { useDidShow } from '@tarojs/taro'
import { View, Text } from '@tarojs/components'
import { SpImage, SpPoint, SpPrice } from '@/components'
import {
  classNames,
  styleNames,
  linkPage,
  pickBy,
  getDistributorId,
  getCurrencySymbol
} from '@/utils'
import { getBrowseHistoryList } from '@/utils/browseHistory'
import doc from '@/doc'
import api from '@/api'
import { AtIcon } from 'taro-ui'
import { useTranslation, $t } from '@/i18n'
import GoodsLayout from '../goods-layout'
import { getGlobalBaseStyle } from '../helper'
import { WgtsContext } from '../wgts-context'
import './index.scss'

export default function WgtGoods(props) {
  useTranslation()
  const { info, id } = props
  const [goodsList, setGoodsList] = useState([])
  const [goodsLeftList, setGoodsLeftList] = useState([])
  const [goodsRightList, setGoodsRightList] = useState([])
  const [loading, setLoading] = useState(true)

  // 从 params 中获取配置和数据，兼容两种数据结构
  const params = info?.params || info || {}
  const base = params.base || {}
  const data = params.data || {}
  const { eActivityId } = useContext(WgtsContext) || {}

  const isPointsmallItems = base.dataType === 'pointsmall_items'

  // 获取外层样式（包含 outerMargin 和背景配置）
  const outerStyle = useMemo(() => {
    return getGlobalBaseStyle(base.outerMargin)
  }, [base.outerMargin])

  // 获取内层样式（包含 innerPadding）
  const innerStyle = useMemo(() => {
    return getGlobalBaseStyle(base.innerPadding)
  }, [base.innerPadding])

  // 从本地存储刷新浏览记录（供 useDidShow 和 useEffect 复用）
  const refreshHistoryGoods = useCallback(() => {
    if (base.dataType !== 'history') return
    const count = base.dataCount || 10
    const list = getBrowseHistoryList(count)
    const goods = list.map((item) => pickBy(item, doc.goods.WGT_SPEEDKILL_GOODS))
    setGoodsList(goods)
    if (base.goodsLayout === 'two') {
      setGoodsLeftList(goods.filter((_, i) => i % 2 === 0))
      setGoodsRightList(goods.filter((_, i) => i % 2 === 1))
    }
  }, [base.dataType, base.dataCount, base.goodsLayout])

  // 页面再次显示时（如从详情返回）重新读取本地浏览记录
  useDidShow(() => {
    refreshHistoryGoods()
  })

  // 获取商品数据
  useEffect(() => {
    const fetchGoods = async () => {
      setLoading(true)
      try {
        const dataType = base.dataType
        const count = base.dataCount || 10 // 本地浏览记录最多 10 条

        // 浏览记录：从本地存储读取（进入商品详情页时写入，最多 10 条）
        if (dataType === 'history') {
          refreshHistoryGoods()
          setLoading(false)
          return
        }

        // 其他类型：走挂件商品接口
        const distributorId = getDistributorId()
        let dataValue = data?.id || ''
        if (['items', 'price'].includes(dataType)) {
          dataValue = data?.id?.split(',') || ''
        }
        const requestParams = {
          data_type: dataType,
          data_value: dataValue,
          num: count,
          distributor_id: distributorId || ''
        }
        if (eActivityId) {
          requestParams.e_activity_id = eActivityId
        }
        const _data = await api.seckill.getWidgetItems(requestParams)
        if (_data && Array.isArray(_data) && _data.length > 0) {
          const goods = pickBy(_data, doc.goods.WGT_SPEEDKILL_GOODS)
          let _goods = goods.slice(0, count)
          setGoodsList(_goods)
          if (base.goodsLayout === 'two') {
            const _itemListLeft = _goods.filter((item, index) => index % 2 == 0)
            const _itemListRight = _goods.filter((item, index) => index % 2 == 1)
            setGoodsLeftList(_itemListLeft)
            setGoodsRightList(_itemListRight)
          }
        }
        setLoading(false)
      } catch (error) {
        console.error('获取商品失败:', error)
        setLoading(false)
      }
    }

    fetchGoods()
  }, [data.id, base.dataCount, base.dataType, eActivityId])

  // 处理更多按钮点击
  const handleClickMore = () => {
    if (base.moreLink) {
      linkPage(base.moreLink)
    } else if (base.dataType === 'history') {
      Taro.navigateTo({
        url: '/marketing/pages/member/item-history'
      })
    } else {
      Taro.navigateTo({
        url: '/subpages/item/list'
      })
    }
  }

  // 处理商品点击：积分商品跳积分详情，否则走 linkPage
  const handleClickItem = (item) => {
    const itemId = item.item_id ?? item.itemId
    if (isPointsmallItems) {
      Taro.navigateTo({
        url: `/subpages/pointshop/espier-detail?id=${itemId}`
      })
      return
    }
    linkPage({
      linkPage: 'goods',
      id: item.goodsId || item.item_id || item.itemId
    })
  }

  const skeletonCount = useMemo(() => {
    const n = Number(base.dataCount) || 4
    if (base.goodsLayout === 'three') return Math.min(n, 3)
    if (base.goodsLayout === 'one') return Math.min(n, 1)
    if (base.goodsLayout === 'two') return Math.min(n, 2)
    return Math.min(n, 6)
  }, [base.dataCount, base.goodsLayout])

  const renderSkeletonCard = (key, variant = 'default') => (
    <View
      key={key}
      className={classNames('wgt-goods__skeleton-card', {
        'wgt-goods__skeleton-card--default': variant === 'default',
        'wgt-goods__skeleton-card--one': variant === 'one',
        'wgt-goods__skeleton-card--hero': variant === 'hero',
        'wgt-goods__skeleton-card--three': variant === 'three'
      })}
    >
      <View className='wgt-goods__skeleton-block' />
      <View className='wgt-goods__skeleton-meta'>
        <View className='wgt-goods__skeleton-line wgt-goods__skeleton-line--title' />
        <View className='wgt-goods__skeleton-line wgt-goods__skeleton-line--price' />
      </View>
    </View>
  )

  const renderSkeleton = () => {
    const layout = base.goodsLayout || 'default'
    const keys = Array.from({ length: skeletonCount }, (_, i) => i)

    if (layout === 'one') {
      return (
        <View className='wgt-goods__one-list wgt-goods__skeleton'>
          {keys.map((i) => renderSkeletonCard(`one-${i}`, 'one'))}
        </View>
      )
    }

    if (layout === 'two') {
      const left = keys.filter((i) => i % 2 === 0)
      const right = keys.filter((i) => i % 2 === 1)
      return (
        <View className='wgt-goods__two-list wgt-goods__skeleton'>
          <View className='wgt-goods__two-list-left'>
            {left.map((i) => renderSkeletonCard(`left-${i}`, 'hero'))}
          </View>
          <View className='wgt-goods__two-list-right'>
            {right.map((i) => renderSkeletonCard(`right-${i}`, 'hero'))}
          </View>
        </View>
      )
    }

    if (layout === 'three') {
      return (
        <View className='wgt-goods__three-list wgt-goods__skeleton'>
          {keys.map((i) => renderSkeletonCard(`three-${i}`, 'three'))}
        </View>
      )
    }

    return (
      <View className='wgt-goods__activity-list wgt-goods__skeleton'>
        {keys.map((i) => renderSkeletonCard(`default-${i}`, 'default'))}
      </View>
    )
  }

  if (!info) {
    return null
  }

  return (
    <View
      className={classNames('wgt wgt-goods')}
      style={styleNames(outerStyle)}
      id={`wgt-goods-${id || ''}`}
    >
      <View className='wgt-goods-body' style={styleNames(innerStyle)}>
        {(base.titleText?.type === 'text' && base.titleText?.text) ||
        (base.titleText?.type === 'image' && base.titleText?.image) ||
        base.moreBtn?.show ? (
          <View className='wgt-goods-head'>
            <View className='wgt-goods-head-hd'>
              {base.titleText?.type === 'text' && base.titleText?.text && (
                <Text
                  className='wgt-goods-head-title'
                  style={styleNames({ color: base.titleColor })}
                >
                  {base.titleText.text}
                </Text>
              )}
              {base.titleText?.type === 'image' && base.titleText?.image && (
                <View className='wgt-goods-head-title-image'>
                  <SpImage src={base.titleText.image} mode='heightFix' />
                </View>
              )}
            </View>
            {base.moreBtn?.show && (
              <View
                className='wgt-goods-head-more'
                onClick={handleClickMore}
                style={styleNames({ color: base.moreBtn?.color })}
              >
                <Text>{$t('8a5d1351.90ef7c')}</Text>
                <AtIcon value='chevron-right' size={14} color={base.moreBtn?.color} />
              </View>
            )}
          </View>
        ) : null}

        {loading ? (
          renderSkeleton()
        ) : (
          <>
            {/* default 布局：活动商品列表 */}
            {(!base.goodsLayout || base.goodsLayout === 'default') && (
              <View className='wgt-goods__activity-list'>
                {goodsList.map((item, index) => (
                  <View
                    className='wgt-goods__activity-item'
                    key={index}
                    onClick={() => handleClickItem(item, index)}
                  >
                    <View className='wgt-goods__activity-item-img'>
                      <SpImage
                        src={item.pic || item.imgUrl}
                        width={154}
                        height={154}
                        mode='aspectFill'
                      />
                      {item.store <= 0 && (
                        <View className='soldout-mask'>
                          <View className='soldout-mask-text'>
                            <Text>{$t('8a5d1351.b12876')}</Text>
                          </View>
                        </View>
                      )}
                    </View>
                    <View className='wgt-goods__activity-item-info'>
                      <View className='wgt-goods__activity-item-title'>
                        {item.itemName || item.title}
                      </View>
                      {isPointsmallItems ? (
                        <View className='wgt-goods__activity-item-point'>
                          <SpPoint value={item.point ?? item.point_exchange ?? 0} />
                          {Number(item.price || 0) > 0 && (
                            <Text
                              className='wgt-goods__activity-item-price__unit'
                              style={{ marginLeft: '4px' }}
                            >
                              +{getCurrencySymbol()}
                              {(item.price || 0).toFixed(2)}
                            </Text>
                          )}
                        </View>
                      ) : (
                        <View className='wgt-goods__activity-item-price'>
                          <Text className='wgt-goods__activity-item-price__unit'>
                            {getCurrencySymbol()}
                          </Text>
                          <Text className='wgt-goods__activity-item-price__text'>
                            {item.mainPrice ||
                              (item.activityPrice
                                ? item.activityPrice.toFixed(2)
                                : item.price?.toFixed(2) || '0.00')}
                          </Text>
                        </View>
                      )}
                    </View>
                  </View>
                ))}
              </View>
            )}
            {['one', 'two', 'three'].includes(base.goodsLayout) && (
              <GoodsLayout
                layout={base.goodsLayout}
                goodsList={goodsList}
                goodsLeftList={goodsLeftList}
                goodsRightList={goodsRightList}
                onClickItem={handleClickItem}
                classNamePrefix='wgt-goods'
                showPrice={!isPointsmallItems}
              />
            )}
          </>
        )}
      </View>
    </View>
  )
}
